export interface P0Env {
  DB:D1Database; GLOBAL_KILL_SWITCH:KVNamespace; AUTH_JWKS:string; TOTP_ENCRYPTION_KEY:string;
  REPOSITORY_APPROVAL_HMAC_KEY:string; REPOSITORY_APPROVAL_HMAC_KEY_VERSION?:string; APP_ORIGIN:string; WEBAUTHN_RP_ID:string; GITHUB_TOKEN?:string;
}
export interface Principal {sub:string;tenantId:string;role:"owner"|"admin"|"member"|"viewer";surface:"owner"|"personal";jti:string;tokenHash:string;}
const enc=new TextEncoder();
const base64url=(bytes:Uint8Array)=>btoa(Array.from(bytes,x=>String.fromCharCode(x)).join("")).replaceAll("+","-").replaceAll("/","_").replace(/=+$/g,"");
const b64u=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
const jsonPart=(s:string)=>JSON.parse(new TextDecoder().decode(b64u(s))) as Record<string,unknown>;
const equal=(a:Uint8Array,b:Uint8Array)=>{if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=(a[i]??0)^(b[i]??0);return diff===0;};
export function billingKillLockEnabled(env:Record<string,string|undefined>):boolean{return env.BILLING_KILL_LOCK!=="false";}
export function paidFallbackAllowed(env:Record<string,string|undefined>):boolean{return env.ALLOW_PAID_FALLBACK==="true";}
export function assertBillingPolicy(path:string,env:Record<string,string|undefined>,method:"GET"|"POST"|"PATCH"|"DELETE"="GET"):void {
  const p=path.toLowerCase();
  if(p.endsWith("/policies/billing-lock")&&method==="POST")return;
  if(["checkout","payment-provider","/provider/activate","/billing/activate","paid-fallback","/fallback/paid"].some(part=>p.includes(part)))throw new Error("PAID_PATH_LOCKED");
  const financialMutation=method!=="GET"&&["billing","treasury","wallet","payout","subscription","invoice","payment","provider"].some(part=>p.includes(part));
  if(financialMutation)throw new Error("BILLING_KILL_LOCK");
  if(p.includes("paid-fallback")||p.includes("/fallback/paid"))throw new Error("PAID_FALLBACK_FORBIDDEN");
}
async function verifyJwt(token:string,env:P0Env,surface:"owner"|"personal"):Promise<Record<string,unknown>>{
  const parts=token.split(".");const encodedHeader=parts[0],encodedClaims=parts[1],encodedSignature=parts[2];if(!encodedHeader||!encodedClaims||!encodedSignature)throw new Error("JWT_MALFORMED");
  const header=jsonPart(encodedHeader),claims=jsonPart(encodedClaims);const alg=String(header.alg||"");
  if(!["EdDSA","RS256","ES256"].includes(alg))throw new Error("JWT_ALGORITHM_FORBIDDEN");
  const issuer=surface==="owner"?"oq-owner-auth":"oq-user-auth",audience=surface==="owner"?"oq-owner-apps":"oq-user-apps";
  if(claims.iss!==issuer||!(claims.aud===audience||(Array.isArray(claims.aud)&&claims.aud.includes(audience))))throw new Error("JWT_SCOPE_MISMATCH");
  const now=Math.floor(Date.now()/1000),iat=Number(claims.iat),exp=Number(claims.exp);
  if(!Number.isFinite(iat)||!Number.isFinite(exp)||exp<=now||iat>now+60||now-iat>900)throw new Error("JWT_TIME_INVALID");
  const jwks=JSON.parse(env.AUTH_JWKS) as {keys:Array<JsonWebKey & {kid?:string;alg?:string}>};const jwk=jwks.keys.find(k=>k.kid===String(header.kid||"")&&(!k.alg||k.alg===alg));
  if(!jwk)throw new Error("JWT_KEY_NOT_TRUSTED");
  claims.__verified_alg=alg;
  const key=await crypto.subtle.importKey("jwk",jwk,alg==="RS256"?{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"}:alg==="ES256"?{name:"ECDSA",namedCurve:"P-256"}:{name:"Ed25519"},false,["verify"]);
  const signature=b64u(encodedSignature),data=enc.encode(encodedHeader+"."+encodedClaims);
  const valid=alg==="ES256"?await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},key,signature,data):await crypto.subtle.verify(alg==="RS256"?{name:"RSASSA-PKCS1-v1_5"}:{name:"Ed25519"},key,signature,data);
  if(!valid)throw new Error("JWT_SIGNATURE_INVALID");return claims;
}
export async function authenticateRequest(request:Request,env:P0Env,required:"owner"|"personal"):Promise<Principal>{
  const auth=request.headers.get("Authorization")||"",match=auth.match(/^Bearer ([A-Za-z0-9._~-]+)$/);
  let sub="",tenantId="",jti="",tokenHash="";
  if(match?.[1]){
    const token=match[1],claims=await verifyJwt(token,env,required);
    sub=String(claims.sub||"");tenantId=String(claims.tenant_id||"");jti=String(claims.jti||"");
    const digest=await crypto.subtle.digest("SHA-256",enc.encode(token));
    tokenHash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("");
  }else{
    const cookieHeader=request.headers.get("Cookie")||"";
    const names=required==="owner"?["__Host-oqv_stage_session","__Host-oqv_prod_session"]:["__Host-oqv_user_session"];
    let rawToken="";
    for(const name of names){const found=cookieHeader.match(new RegExp("(?:^|;\\s*)"+name+"=([a-f0-9]{64})(?:;|$)"));if(found?.[1]){rawToken=found[1];break;}}
    if(!rawToken)throw new Error("AUTH_REQUIRED");
    const digest=await crypto.subtle.digest("SHA-256",enc.encode(rawToken));
    tokenHash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("");
    const session=await env.DB.prepare("SELECT s.id,s.tenant_id,s.issuer,s.audience,s.expires_at,u.id AS user_id,m.role FROM auth_sessions s JOIN users u ON u.id=s.user_id JOIN tenant_memberships m ON m.tenant_id=s.tenant_id AND m.user_id=s.user_id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND u.status='active'").bind(tokenHash,new Date().toISOString()).first<{id:string;tenant_id:string;issuer:string;audience:string;expires_at:string;user_id:string;role:string}>();
    const issuer=required==="owner"?"oq-owner-auth":"oq-user-auth",audience=required==="owner"?"oq-owner-apps":"oq-user-apps";
    if(!session||session.issuer!==issuer||session.audience!==audience)throw new Error("SESSION_SCOPE_MISMATCH");
    sub=session.user_id;tenantId=session.tenant_id;jti=session.id;
  }
  if(!sub||!tenantId||!jti)throw new Error("JWT_CLAIMS_REQUIRED");
  const membership=await env.DB.prepare("SELECT role FROM tenant_memberships WHERE tenant_id=? AND user_id=?").bind(tenantId,sub).first<{role:string}>();
  if(!membership||!(required==="owner"?membership.role==="owner":["owner","admin","member","viewer"].includes(membership.role)))throw new Error("TENANT_MEMBERSHIP_FORBIDDEN");
  if(required==="owner"){
    const trust=await env.DB.prepare("SELECT issuer,audience,enabled,allowed_algorithms_json,max_token_age_seconds,clock_skew_seconds FROM auth_trust_policies WHERE tenant_id=? AND session_surface='owner'").bind(tenantId).first<{issuer:string;audience:string;enabled:number;allowed_algorithms_json:string;max_token_age_seconds:number;clock_skew_seconds:number}>();
    if(!trust||trust.enabled!==1||trust.issuer!=="oq-owner-auth"||trust.audience!=="oq-owner-apps")throw new Error("OWNER_TRUST_POLICY_DISABLED");
    const allowed=JSON.parse(trust.allowed_algorithms_json) as string[];
    if(match?.[1]&&!allowed.includes(String((await verifyJwt(match[1],env,required)).__verified_alg)))throw new Error("OWNER_TRUST_ALGORITHM_FORBIDDEN");
    if(match?.[1]){const claims=await verifyJwt(match[1],env,required);if(Math.floor(Date.now()/1000)-Number(claims.iat)>trust.max_token_age_seconds+trust.clock_skew_seconds)throw new Error("OWNER_TOKEN_TOO_OLD");}
  }
  return {sub,tenantId,role:membership.role as Principal["role"],surface:required==="owner"?"owner":"personal",jti,tokenHash};
}
export async function requireFreshOwnerStepUp(p:Principal,env:P0Env):Promise<void>{
  const row=await env.DB.prepare("SELECT expires_at FROM owner_step_up_sessions WHERE tenant_id=? AND user_id=? AND token_hash=? AND revoked_at IS NULL AND expires_at>?").bind(p.tenantId,p.sub,p.tokenHash,new Date().toISOString()).first();
  if(!row)throw new Error("OWNER_STEP_UP_REQUIRED");
}
function derEcdsaToP1363(signature:Uint8Array):Uint8Array{
  if(signature.length<8||signature[0]!==0x30)throw new Error("WEBAUTHN_SIGNATURE_FORMAT_INVALID");
  let offset=2;if(signature[1]===0x81)offset=3;else if(signature[1]===0x82)offset=4;
  if(signature[offset]!==0x02)throw new Error("WEBAUTHN_SIGNATURE_FORMAT_INVALID");const rLength=signature[offset+1]??0;const r=signature.slice(offset+2,offset+2+rLength);offset+=2+rLength;
  if(signature[offset]!==0x02)throw new Error("WEBAUTHN_SIGNATURE_FORMAT_INVALID");const sLength=signature[offset+1]??0;const s=signature.slice(offset+2,offset+2+sLength);
  const trim=(v:Uint8Array)=>{let i=0;while(i<v.length-32&&v[i]===0)i++;const x=v.slice(i);if(x.length>32)throw new Error("WEBAUTHN_SIGNATURE_FORMAT_INVALID");const out=new Uint8Array(32);out.set(x,32-x.length);return out;};
  const out=new Uint8Array(64);out.set(trim(r),0);out.set(trim(s),32);return out;
}
function base32Decode(s:string):Uint8Array{const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";let bits=0,value=0,out:number[]=[];for(const c of s.replace(/=+$/,"").toUpperCase()){const n=alphabet.indexOf(c);if(n<0)throw new Error("TOTP_SECRET_INVALID");value=(value<<5)|n;bits+=5;if(bits>=8){out.push((value>>>(bits-8))&255);bits-=8;}}return new Uint8Array(out);}
async function decryptTotpSecret(ciphertext:string,env:P0Env):Promise<Uint8Array>{
  const keyBytes=b64u(env.TOTP_ENCRYPTION_KEY);if(keyBytes.length!==32)throw new Error("TOTP_ENCRYPTION_KEY_INVALID");const key=await crypto.subtle.importKey("raw",keyBytes,"AES-GCM",false,["decrypt"]);
  const raw=b64u(ciphertext),iv=raw.slice(0,12),data=raw.slice(12);const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv},key,data);return new Uint8Array(clear);
}
async function verifyTotp(secret:Uint8Array,code:string,now=Date.now()):Promise<number|null>{
  if(!/^\d{6}$/.test(code))return null;const counter=Math.floor(now/30000);
  const key=await crypto.subtle.importKey("raw",secret,{name:"HMAC",hash:"SHA-1"},false,["sign"]);
  for(let drift=-1;drift<=1;drift++){const b=new ArrayBuffer(8),v=new DataView(b);v.setUint32(4,counter+drift);const h=new Uint8Array(await crypto.subtle.sign("HMAC",key,b));const last=h[h.length-1]??0;const off=last&15;const n=(((h[off]??0)&127)<<24)|((h[off+1]??0)<<16)|((h[off+2]??0)<<8)|(h[off+3]??0);if(String(n%1000000).padStart(6,"0")===code)return counter+drift;}return null;
}
export async function verifyOwnerStepUp(p:Principal,env:P0Env,proof:Record<string,unknown>,request:Request):Promise<string>{
  let valid=false;
  if(proof.kind==="totp"&&typeof proof.code==="string"){
    const row=await env.DB.prepare("SELECT totp_secret_ciphertext,last_used_counter FROM owner_mfa_credentials WHERE tenant_id=? AND user_id=? AND credential_type='totp' AND enabled=1").bind(p.tenantId,p.sub).first<{totp_secret_ciphertext:string;last_used_counter:number|null}>();
    if(!row)throw new Error("TOTP_NOT_ENROLLED");
    const matchedCounter=await verifyTotp(await decryptTotpSecret(row.totp_secret_ciphertext,env),proof.code);
    if(matchedCounter===null)throw new Error("SECOND_FACTOR_REJECTED");
    const consumed=await env.DB.prepare("UPDATE owner_mfa_credentials SET last_used_counter=? WHERE tenant_id=? AND user_id=? AND credential_type='totp' AND enabled=1 AND (last_used_counter IS NULL OR last_used_counter<?)").bind(matchedCounter,p.tenantId,p.sub,matchedCounter).run();
    if(consumed.meta.changes!==1)throw new Error("TOTP_REPLAY_REJECTED");valid=true;
  }else if(proof.kind==="webauthn"){
    const id=String(proof.credentialId||"");const row=await env.DB.prepare("SELECT public_key_jwk FROM owner_mfa_credentials WHERE tenant_id=? AND user_id=? AND credential_type='webauthn' AND credential_id=? AND enabled=1").bind(p.tenantId,p.sub,id).first<{public_key_jwk:string}>();
    if(!row)throw new Error("WEBAUTHN_CREDENTIAL_UNKNOWN");
    const clientBytes=b64u(String(proof.clientDataJSON||"")),client=JSON.parse(new TextDecoder().decode(clientBytes)) as Record<string,unknown>;
    if(client.type!=="webauthn.get"||client.origin!==env.APP_ORIGIN||client.crossOrigin===true)throw new Error("WEBAUTHN_CLIENT_DATA_INVALID");
    const challenge=await env.DB.prepare("SELECT id,challenge FROM owner_webauthn_challenges WHERE tenant_id=? AND user_id=? AND token_hash=? AND expires_at>? AND used_at IS NULL").bind(p.tenantId,p.sub,p.tokenHash,new Date().toISOString()).first<{id:string;challenge:string}>();
    if(!challenge||client.challenge!==challenge.challenge)throw new Error("WEBAUTHN_CHALLENGE_INVALID");
    const authData=b64u(String(proof.authenticatorData||""));if(authData.length<37)throw new Error("WEBAUTHN_AUTH_DATA_INVALID");
    const rpHash=new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(env.WEBAUTHN_RP_ID)));if(!equal(authData.slice(0,32),rpHash)||((authData[32]??0)&5)!==5)throw new Error("WEBAUTHN_RP_OR_FLAGS_INVALID");
    const clientHash=new Uint8Array(await crypto.subtle.digest("SHA-256",clientBytes));const signed=new Uint8Array(authData.length+clientHash.length);signed.set(authData);signed.set(clientHash,authData.length);
    const jwk=JSON.parse(row.public_key_jwk) as JsonWebKey;const key=await crypto.subtle.importKey("jwk",jwk,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
    valid=await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},key,derEcdsaToP1363(b64u(String(proof.signature||""))),signed);
    if(valid){
      const consumed=await env.DB.prepare("UPDATE owner_webauthn_challenges SET used_at=? WHERE id=? AND tenant_id=? AND user_id=? AND token_hash=? AND challenge=? AND used_at IS NULL").bind(new Date().toISOString(),challenge.id,p.tenantId,p.sub,p.tokenHash,challenge.challenge).run();
      if(consumed.meta.changes!==1)throw new Error("WEBAUTHN_CHALLENGE_REPLAY_REJECTED");
    }
  }else throw new Error("SECOND_FACTOR_PROOF_INVALID");
  if(!valid)throw new Error("SECOND_FACTOR_REJECTED");
  const expires=new Date(Date.now()+5*60_000).toISOString();
  await env.DB.prepare("INSERT INTO owner_step_up_sessions(id,tenant_id,user_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT(tenant_id,user_id,token_hash) DO UPDATE SET expires_at=excluded.expires_at,revoked_at=NULL").bind(crypto.randomUUID(),p.tenantId,p.sub,p.tokenHash,expires,new Date().toISOString()).run();
  return expires;
}
