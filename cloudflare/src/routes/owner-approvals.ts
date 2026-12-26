import {authenticateRequest,requireFreshOwnerStepUp,type P0Env} from "../middleware/policy-and-auth";
import type {Principal} from "../middleware/policy-and-auth";
const enc=new TextEncoder();
const b64=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const constantTime=(a:Uint8Array,b:Uint8Array)=>{if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=(a[i]??0)^(b[i]??0);return diff===0;};
export async function hmacApprovalPayload(payload:string,keyText:string):Promise<Uint8Array>{
 const key=await crypto.subtle.importKey("raw",enc.encode(keyText),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode(payload)));
}
export function validateSignedApprovalRecord(record:Record<string,unknown>,now=Date.now()):string|null{
 if(record.used_at||record.consumed_at)return "APPROVAL_REPLAY_OR_ALREADY_DECIDED";
 const expires=Date.parse(String(record.expires_at));if(!Number.isFinite(expires)||expires<=now)return "APPROVAL_EXPIRED";
 if(!/^[a-f0-9]{40}$/i.test(String(record.commit_sha)))return "COMMIT_SHA_MUST_BE_40_HEX";
 if(!/^[a-f0-9]{32}$/i.test(String(record.nonce||"")))return "APPROVAL_NONCE_INVALID";
 return null;
}
export async function verifyApprovalSignature(payload:string,signatureB64:string,keyText:string):Promise<boolean>{
 if(!keyText||keyText.length<32)return false;
 let supplied:Uint8Array;try{supplied=Uint8Array.from(atob(signatureB64),c=>c.charCodeAt(0));}catch{return false;}
 const expected=await hmacApprovalPayload(payload,keyText);return constantTime(expected,supplied);
}
function canonical(v:{project_id:string;repo_url:string;branch:string;commit_sha:string;expires_at:string}):string{
 return JSON.stringify({project_id:v.project_id,repo_url:v.repo_url,branch:v.branch,commit_sha:v.commit_sha.toLowerCase(),expires_at:v.expires_at});
}
function response(body:unknown,status=200):Response{return Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});}
export async function handleOwnerApproval(request:Request,env:P0Env):Promise<Response>{
 if(request.method!=="POST")return response({error:"METHOD_NOT_ALLOWED"},405);
 let p:Principal;try{p=await authenticateRequest(request,env,"owner");await requireFreshOwnerStepUp(p,env);}catch(e){return response({error:String((e as Error).message||"AUTH_REJECTED")},401);}
 let d:Record<string,unknown>;try{d=await request.json() as Record<string,unknown>;}catch{return response({error:"INVALID_JSON"},400);}
 const id=String(d.id||""),decision=String(d.decision||"");
 if(!/^[a-f0-9-]{16,64}$/i.test(id)||!["approved","rejected"].includes(decision))return response({error:"INVALID_DECISION"},400);
 const row=await env.DB.prepare("SELECT s.id,s.approval_id,s.project_id,s.repository_owner,s.repository_name,s.branch_name,s.commit_sha,s.signature_b64,s.signature_algorithm,s.expires_at,s.used_at,s.nonce,s.repo_url,s.signing_key_version,a.status FROM repository_signed_approvals s JOIN approvals a ON a.id=s.approval_id AND a.tenant_id=s.tenant_id WHERE s.id=? AND s.tenant_id=?").bind(id,p.tenantId).first<Record<string,unknown>>();
 if(!row){
  const generic=await env.DB.prepare("SELECT id,action_type,status,requested_by FROM approvals WHERE id=? AND tenant_id=?").bind(id,p.tenantId).first<{id:string;action_type:string;status:string;requested_by:string}>();
  if(!generic||generic.action_type!=="global_kill_switch_release")return response({error:"SIGNED_APPROVAL_NOT_FOUND"},404);
  if(generic.status!=="pending")return response({error:"APPROVAL_NOT_PENDING"},409);
  if(generic.requested_by===p.sub)return response({error:"DUAL_OWNER_APPROVAL_REQUIRED"},403);
  const now=new Date().toISOString();
  const changed=await env.DB.prepare("UPDATE approvals SET status='approved',decided_by=?,decided_at=?,decision_note=? WHERE id=? AND tenant_id=? AND status='pending'").bind(p.sub,now,String(d.note||"").slice(0,500),id,p.tenantId).run();
  if(changed.meta.changes!==1)return response({error:"APPROVAL_DECISION_RACE"},409);
  await env.DB.prepare("INSERT INTO audit_events(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json,created_at) VALUES(?,?,?,'global_kill_switch_release_approved','system',?,?,?)").bind(crypto.randomUUID(),p.tenantId,p.sub,id,JSON.stringify({requested_by:generic.requested_by,approved_by:p.sub}),now).run();
  await env.DB.prepare("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json,created_at) VALUES(?,?,?,'global_kill_switch_release_approved','system',?,?,?)").bind(crypto.randomUUID(),p.tenantId,p.sub,id,JSON.stringify({requested_by:generic.requested_by,approved_by:p.sub}),now).run();
  return response({ok:true,id,decision:"approved"});
 }
 if(row.status!=="pending")return response({error:"APPROVAL_REPLAY_OR_ALREADY_DECIDED"},409);
 const validation=validateSignedApprovalRecord(row);if(validation)return response({error:validation},409);
 const sha=String(row.commit_sha);if(String(row.signature_algorithm||"")!=="HMAC-SHA256")return response({error:"SIGNATURE_ALGORITHM_FORBIDDEN"},409);
 if(!env.REPOSITORY_APPROVAL_HMAC_KEY||env.REPOSITORY_APPROVAL_HMAC_KEY.length<32)return response({error:"APPROVAL_SIGNING_KEY_NOT_CONFIGURED"},503);if(!env.REPOSITORY_APPROVAL_HMAC_KEY_VERSION||String(row.signing_key_version)!==env.REPOSITORY_APPROVAL_HMAC_KEY_VERSION)return response({error:"APPROVAL_SIGNING_KEY_VERSION_MISMATCH"},409);const nonce=String(row.nonce||"");if(!/^[a-f0-9]{32}$/i.test(nonce))return response({error:"APPROVAL_NONCE_INVALID"},409);const repoUrl="https://github.com/"+row.repository_owner+"/"+row.repository_name;if(String(row.repo_url||repoUrl)!==repoUrl)return response({error:"REPOSITORY_URL_SCOPE_MISMATCH"},409);
 const projectScope=await env.DB.prepare("SELECT p.id FROM projects p JOIN project_repository_connections c ON c.project_id=p.id AND c.tenant_id=p.tenant_id WHERE p.id=? AND p.tenant_id=? AND c.repository_owner=? AND c.repository_name=? AND c.base_branch=? AND c.enabled=1").bind(row.project_id,p.tenantId,row.repository_owner,row.repository_name,row.branch_name).first();
 if(!projectScope)return response({error:"APPROVAL_PROJECT_REPOSITORY_SCOPE_MISMATCH"},409);
 const payload={project_id:String(row.project_id),repo_url:repoUrl,branch:String(row.branch_name),commit_sha:sha,expires_at:String(row.expires_at)};
 if(!await verifyApprovalSignature(canonical(payload),String(row.signature_b64),env.REPOSITORY_APPROVAL_HMAC_KEY))return response({error:"SIGNATURE_INVALID"},409);
 if(!env.GITHUB_TOKEN)return response({error:"GITHUB_TOKEN_REQUIRED"},503);
 {
  const current=await fetch("https://api.github.com/repos/"+row.repository_owner+"/"+row.repository_name+"/commits/"+encodeURIComponent(String(row.branch_name)),{headers:{Authorization:"Bearer "+env.GITHUB_TOKEN,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"}});
  if(!current.ok)return response({error:"REPOSITORY_REVISION_UNAVAILABLE"},503);
  const commit=await current.json() as {sha?:string};if(String(commit.sha||"").toLowerCase()!==sha.toLowerCase())return response({error:"COMMIT_SHA_CHANGED"},409);
 }
 const now=new Date().toISOString();
 const result=await env.DB.prepare("UPDATE repository_signed_approvals SET used_at=?,consumed_at=? WHERE id=? AND tenant_id=? AND used_at IS NULL AND consumed_at IS NULL AND nonce=? AND expires_at>? AND commit_sha=?").bind(now,now,id,p.tenantId,nonce,now,sha).run();
 if(result.meta.changes!==1)return response({error:"APPROVAL_REPLAY_OR_SCOPE_CHANGED"},409);
 const update=await env.DB.prepare("UPDATE approvals SET status=?,decided_by=?,decided_at=?,decision_note=? WHERE id=? AND tenant_id=? AND status='pending'").bind(decision==="approved"?"approved":"rejected",p.sub,now,String(d.note||"").slice(0,500),row.approval_id,p.tenantId).run();
 await env.DB.prepare("INSERT INTO audit_events(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),p.tenantId,p.sub,"signed_repository_approval_"+decision,"approval",row.approval_id,JSON.stringify({signed_approval_id:id,project_id:row.project_id,repo_url:repoUrl,branch:row.branch_name,commit_sha:sha,nonce,used_at:now,approval_update_changes:update.meta.changes}),now).run();
 await env.DB.prepare("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),p.tenantId,p.sub,"signed_repository_approval_"+decision,"approval",row.approval_id,JSON.stringify({signed_approval_id:id,project_id:row.project_id,repo_url:repoUrl,branch:row.branch_name,commit_sha:sha,nonce,used_at:now,approval_update_changes:update.meta.changes}),now).run();
 if(update.meta.changes!==1)return response({error:"APPROVAL_DECISION_RACE"},409);
 return response({ok:true,id:String(row.approval_id),decision,used_at:now});
}
