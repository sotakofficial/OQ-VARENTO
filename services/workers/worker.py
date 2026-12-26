from __future__ import annotations
import asyncio, ipaddress, json, os, re, socket, subprocess, sys, uuid
from pathlib import Path
from urllib.parse import urlparse
import aiohttp
from aiohttp.abc import AbstractResolver
from redis.asyncio import Redis

REDIS_URL=os.environ["REDIS_URL"]
MEDIA_ROOT=Path(os.environ.get("MEDIA_ROOT","/var/lib/oq-varento/media")).resolve()
ALLOWED_HOSTS={x.strip().lower() for x in os.environ.get("CHANNEL_AUDIT_ALLOWED_HOSTS","").split(",") if x.strip()}
BILLING_KILL_LOCK=os.environ.get("BILLING_KILL_LOCK","true").lower()=="true"
ALLOW_PAID_FALLBACK=os.environ.get("ALLOW_PAID_FALLBACK","false").lower()=="true"
GLOBAL_KILL_SWITCH=os.environ.get("GLOBAL_KILL_SWITCH","false").lower()=="true"

def require_scope(job):
    values=tuple(str(job.get(k,"")) for k in ("tenant_id","project_id","employee_id"))
    if not all(1<=len(v)<=128 and v not in {".",".."} and re.fullmatch(r"[A-Za-z0-9_.:-]+",v) for v in values):
        raise ValueError("JOB_SCOPE_INVALID")
    return values

def safe_media_path(value,scope):
    base=(MEDIA_ROOT/scope[0]/scope[1]/scope[2]).resolve()
    path=(base/value).resolve()
    if base not in path.parents or path==base:
        raise ValueError("MEDIA_PATH_OUTSIDE_TENANT_PROJECT_EMPLOYEE_ROOT")
    return path

def public_addresses(host):
    try: rows=socket.getaddrinfo(host,None,type=socket.SOCK_STREAM)
    except socket.gaierror as exc: raise ValueError("CHANNEL_DNS_LOOKUP_FAILED") from exc
    addresses={ipaddress.ip_address(row[4][0]) for row in rows}
    if not addresses or any(not ip.is_global for ip in addresses):
        raise ValueError("SSRF_PRIVATE_OR_NON_PUBLIC_DESTINATION")
    return sorted(str(ip) for ip in addresses)

class PinnedResolver(AbstractResolver):
    def __init__(self,host,addresses): self.host=host; self.addresses=addresses
    async def resolve(self,host,port=0,family=socket.AF_INET):
        if host.lower()!=self.host: raise OSError("UNEXPECTED_DNS_HOST")
        return [{"hostname":host,"host":address,"port":port,"family":socket.AF_INET6 if ":" in address else socket.AF_INET,"proto":0,"flags":0} for address in self.addresses]
    async def close(self): return None

async def audit_channel(job):
    url=str(job.get("url","")); parsed=urlparse(url)
    if parsed.scheme!="https" or not parsed.hostname or parsed.username or parsed.password or parsed.port not in (None,443):
        raise ValueError("CHANNEL_URL_REJECTED")
    host=parsed.hostname.lower()
    if ALLOWED_HOSTS and host not in ALLOWED_HOSTS: raise ValueError("CHANNEL_HOST_NOT_ALLOWLISTED")
    addresses=public_addresses(host)
    resolver=PinnedResolver(host,addresses)
    connector=aiohttp.TCPConnector(resolver=resolver,ssl=True,limit=4)
    timeout=aiohttp.ClientTimeout(total=8,connect=3,sock_read=4)
    async with aiohttp.ClientSession(connector=connector,timeout=timeout,trust_env=False) as client:
        async with client.get(url,headers={"User-Agent":"OQ-VARENTO-ChannelAudit/1.0"},allow_redirects=False) as response:
            if 300<=response.status<400: raise ValueError("CHANNEL_REDIRECT_REQUIRES_REVALIDATION")
            chunks=[]; total=0
            async for chunk in response.content.iter_chunked(16384):
                total+=len(chunk)
                if total>524288: break
                chunks.append(chunk)
            body=b"".join(chunks).decode("utf-8","replace")
            status=response.status
    match=re.search(r"<title[^>]*>(.*?)</title",body,re.I|re.S)
    title=re.sub(r"\s+"," ",match.group(1)).strip()[:240] if match else ""
    return {"state":"BETA_STAGING","http_status":status,"title":title,"host":host,"resolved_public_addresses":addresses,"bytes_read":total}

def transcode_video(job,scope):
    source=safe_media_path(str(job.get("source_path","")).replace(chr(92),"/"),scope)
    if not source.is_file(): raise ValueError("VIDEO_SOURCE_NOT_FOUND")
    output=safe_media_path(str(job.get("output_path") or (uuid.uuid4().hex+".mp4")).replace(chr(92),"/"),scope)
    output.parent.mkdir(parents=True,exist_ok=True)
    command=["ffmpeg","-nostdin","-v","error","-i",str(source),"-map_metadata","-1","-c:v","libx264","-preset","veryfast","-crf","23","-c:a","aac","-movflags","+faststart","-y",str(output)]
    result=subprocess.run(command,capture_output=True,text=True,timeout=900,check=False)
    if result.returncode:
        output.unlink(missing_ok=True)
        raise RuntimeError("VIDEO_TRANSCODE_FAILED:"+result.stderr[-500:])
    return {"state":"BETA_STAGING","output_path":str(output.relative_to((MEDIA_ROOT/scope[0]/scope[1]/scope[2]).resolve())),"bytes":output.stat().st_size}

async def run():
    if BILLING_KILL_LOCK is not True or ALLOW_PAID_FALLBACK is not False:
        raise RuntimeError("BILLING_POLICY_CONFIGURATION_INVALID")
    redis=Redis.from_url(REDIS_URL,decode_responses=True)
    await redis.ping()
    while True:
        kill_value=await redis.get("oqv:global-kill-switch")
        if GLOBAL_KILL_SWITCH or kill_value in ("1","true","LOCKED","active"):
            await asyncio.sleep(2)
            continue
        item=await redis.brpop(["oqv:jobs:video","oqv:jobs:channel-audit"],timeout=5)
        if not item: continue
        kill_value=await redis.get("oqv:global-kill-switch")
        if GLOBAL_KILL_SWITCH or kill_value in ("1","true","LOCKED","active"):
            await redis.lpush(item[0],item[1])
            await asyncio.sleep(1)
            continue
        queue,payload=item; job={}
        try:
            job=json.loads(payload); tenant,project,employee=require_scope(job)
            if job.get("billing_kill_lock") is not True: raise ValueError("JOB_BILLING_LOCK_REQUIRED")
            result=await asyncio.to_thread(transcode_video,job,(tenant,project,employee)) if queue.endswith(":video") else await audit_channel(job)
            await redis.hset("oqv:job-results:"+tenant+":"+project+":"+employee+":"+str(job.get("job_id","")),mapping={"status":"completed","tenant_id":tenant,"project_id":project,"employee_id":employee,"result":json.dumps(result)})
        except Exception as exc:
            await redis.hset("oqv:job-results:"+str(job.get("tenant_id","unknown"))+":"+str(job.get("project_id","unknown"))+":"+str(job.get("employee_id","unknown"))+":"+str(job.get("job_id","unknown")),mapping={"status":"failed","error":str(exc)[:600]})

async def main():
    redis=Redis.from_url(REDIS_URL,decode_responses=True)
    await redis.ping()
    await redis.aclose()
    if "--healthcheck" not in sys.argv: await run()

if __name__=="__main__": asyncio.run(main())
