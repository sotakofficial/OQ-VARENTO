import {authenticateRequest,assertBillingPolicy,verifyOwnerStepUp,type P0Env,type Principal} from "./middleware/policy-and-auth";
import {handleOwnerApproval} from "./routes/owner-approvals";
import {handleOwnerKillSwitch,readGlobalKillSwitch} from "./routes/owner-kill-switch";
const json=(v:unknown,s=200)=>Response.json(v,{status:s,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
function authStatus(e:unknown):number{return String((e as Error).message||"").includes("REQUIRED")?401:403;}
export async function handleP0Request(request:Request,env:P0Env):Promise<Response|null>{
 const u=new URL(request.url),path=u.pathname;
 const p0ControlPaths=new Set(["/api/v1/owner/kill-switch","/api/v1/owner/kill-switch/release-request","/api/v1/owner/approvals/decision","/api/v1/owner/auth/step-up","/api/v1/owner/auth/webauthn/challenge","/api/v1/owner/policies/billing-lock","/api/v1/owner/security/scan","/api/auth/login","/api/auth/bootstrap","/api/user/auth/login","/api/user/auth/register","/api/user/auth/verify-registration"]);
 if(path.startsWith("/api/")&&request.method!=="GET"&&await readGlobalKillSwitch(env)&&!p0ControlPaths.has(path))return json({error:"GLOBAL_KILL_SWITCH_ENABLED",code:"P0_GLOBAL_STOP"},423);
 try{assertBillingPolicy(path,env as unknown as Record<string,string|undefined>,request.method as "GET"|"POST"|"PATCH"|"DELETE");}catch(e){return json({error:String((e as Error).message)},423);}
 if(path==="/api/v1/owner/approvals/decision")return handleOwnerApproval(request,env);
 if(path==="/api/v1/owner/kill-switch/release-request"){
  if(request.method!=="POST")return json({error:"METHOD_NOT_ALLOWED"},405);
  let p:Principal;try{p=await authenticateRequest(request,env,"owner");const m=await import("./middleware/policy-and-auth");await m.requireFreshOwnerStepUp(p,env);}catch(e){return json({error:String((e as Error).message)},authStatus(e));}
  const now=new Date().toISOString(),id=crypto.randomUUID();
  await env.DB.prepare("INSERT INTO approvals(id,tenant_id,requested_by,action_type,resource_type,resource_id,payload_json,status,created_at) VALUES(?,?,?,'global_kill_switch_release','system','global',?,'pending',?)").bind(id,p.tenantId,p.sub,JSON.stringify({requested_at:now}),now).run();
  await env.DB.prepare("INSERT INTO audit_events(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json,created_at) VALUES(?,?,?,'global_kill_switch_release_requested','system','global',?,?)").bind(crypto.randomUUID(),p.tenantId,p.sub,JSON.stringify({approval_id:id}),now).run();
  return json({ok:true,approval_id:id,status:"pending"});
 }
 if(path==="/api/v1/owner/kill-switch")return handleOwnerKillSwitch(request,env);
 if(path==="/api/v1/owner/policies/billing-lock"){
  if(request.method!=="POST")return json({error:"METHOD_NOT_ALLOWED"},405);
  let p:Principal;try{p=await authenticateRequest(request,env,"owner");await import("./middleware/policy-and-auth").then(m=>m.requireFreshOwnerStepUp(p,env));}catch(e){return json({error:String((e as Error).message)},authStatus(e));}
  const now=new Date().toISOString();
  await env.DB.prepare("UPDATE agent_runtime_controls SET billing_kill_lock_enabled=1,billing_lock_reason='owner_enforced_default_deny',updated_by=?,updated_at=?").bind(p.sub,now).run();
  await env.DB.prepare("INSERT INTO audit_events(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json,created_at) VALUES(?,?,?,'billing_kill_lock_enforced','billing','global',?,?)").bind(crypto.randomUUID(),p.tenantId,p.sub,JSON.stringify({billing_kill_lock_enabled:true,paid_fallback_allowed:false}),now).run();
  await env.DB.prepare("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json,created_at) VALUES(?,?,?,'billing_kill_lock_enforced','billing','global',?,?)").bind(crypto.randomUUID(),p.tenantId,p.sub,JSON.stringify({billing_kill_lock_enabled:true,paid_fallback_allowed:false}),now).run();
  return json({ok:true,billing_kill_lock_enabled:true,allow_paid_fallback:false});
 }
 if(path==="/api/v1/owner/security/scan"){
  if(request.method!=="POST")return json({error:"METHOD_NOT_ALLOWED"},405);
  let p:Principal;try{p=await authenticateRequest(request,env,"owner");const m=await import("./middleware/policy-and-auth");await m.requireFreshOwnerStepUp(p,env);}catch(e){return json({error:String((e as Error).message)},authStatus(e));}
  const now=new Date().toISOString();
  const [trust,controls,mfa,jobs]=await Promise.all([
   env.DB.prepare("SELECT enabled,issuer,audience FROM auth_trust_policies WHERE tenant_id=? AND session_surface='owner'").bind(p.tenantId).first<{enabled:number;issuer:string;audience:string}>(),
   env.DB.prepare("SELECT billing_kill_lock_enabled,kill_switch_enabled FROM agent_runtime_controls WHERE tenant_id=?").bind(p.tenantId).first<{billing_kill_lock_enabled:number;kill_switch_enabled:number}>(),
   env.DB.prepare("SELECT COUNT(*) AS n FROM owner_mfa_credentials WHERE tenant_id=? AND user_id=? AND enabled=1").bind(p.tenantId,p.sub).first<{n:number}>(),
   env.DB.prepare("SELECT COUNT(*) AS n FROM agent_jobs WHERE tenant_id=? AND status IN ('queued','scheduled','running')").bind(p.tenantId).first<{n:number}>()
  ]);
  const findings:string[]=[];
  if(!trust||Number(trust.enabled)!==1||trust.issuer!=="oq-owner-auth"||trust.audience!=="oq-owner-apps")findings.push("owner_auth_trust_policy_not_active");
  if(!controls||Number(controls.billing_kill_lock_enabled)!==1)findings.push("billing_kill_lock_not_enforced");
  if(!mfa||Number(mfa.n)<1)findings.push("owner_second_factor_not_enrolled");
  if(!controls||Number(controls.kill_switch_enabled)!==1)findings.push("tenant_worker_kill_switch_not_enabled");
  await env.DB.prepare("INSERT INTO audit_events(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json,created_at) VALUES(?,?,?,'owner_security_scan_completed','security','worker',?,?)").bind(crypto.randomUUID(),p.tenantId,p.sub,JSON.stringify({requested_at:now,findings,active_jobs:Number(jobs?.n||0),scanner:"p0-runtime-policy-checks"}),now).run();
  return json({ok:true,scan:"p0-runtime-policy-checks",status:findings.length?"findings":"passed",findings,active_jobs:Number(jobs?.n||0),scanned_at:now});
 }
 if(path==="/api/v1/owner/auth/webauthn/challenge"){
  if(request.method!=="POST")return json({error:"METHOD_NOT_ALLOWED"},405);
  try{
   const p=await authenticateRequest(request,env,"owner");
   const bytes=crypto.getRandomValues(new Uint8Array(32));const challenge=btoa(Array.from(bytes,x=>String.fromCharCode(x)).join("")).replaceAll("+","-").replaceAll("/","_").replace(/=+$/g,"");
   const expires=new Date(Date.now()+120000).toISOString();
   await env.DB.prepare("INSERT INTO owner_webauthn_challenges(id,tenant_id,user_id,token_hash,challenge,expires_at) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),p.tenantId,p.sub,p.tokenHash,challenge,expires).run();
   return json({challenge,expiresAt:expires,rpId:env.WEBAUTHN_RP_ID});
  }catch(e){return json({error:String((e as Error).message)},authStatus(e));}
 }
 if(path==="/api/v1/owner/auth/step-up"){
  if(request.method!=="POST")return json({error:"METHOD_NOT_ALLOWED"},405);
  try{const p=await authenticateRequest(request,env,"owner");const proof=await request.json() as Record<string,unknown>;const expiry=await verifyOwnerStepUp(p,env,proof,request);return json({stepUpVerifiedUntil:expiry});}catch(e){return json({error:String((e as Error).message||"STEP_UP_REJECTED")},authStatus(e));}
 }
 if(path.startsWith("/api/v1/owner/")){
  try{await authenticateRequest(request,env,"owner");}catch(e){return json({error:String((e as Error).message)},authStatus(e));}
  return json({error:"OWNER_ROUTE_NOT_IMPLEMENTED_IN_P0_CONTRACT"},404);
 }
 if(path.startsWith("/api/v1/user/")){
  try{const p=await authenticateRequest(request,env,"personal");
   if(path==="/api/v1/user/conversations"&&request.method==="GET"){
    const rows=await env.DB.prepare("SELECT id,title,status,project_id,created_at,updated_at FROM user_conversations WHERE tenant_id=? AND user_id=? ORDER BY updated_at DESC LIMIT 100").bind(p.tenantId,p.sub).all();return json({conversations:rows.results});
   }
   if(path==="/api/v1/user/conversations"&&request.method==="POST"){
    const d=await request.json() as {title?:string;projectId?:string|null;project_id?:string|null};const projectId=d.projectId??d.project_id??null;
    if(projectId){const project=await env.DB.prepare("SELECT id FROM projects WHERE id=? AND tenant_id=?").bind(projectId,p.tenantId).first();if(!project)return json({error:"PROJECT_NOT_FOUND"},404);}
    const id=crypto.randomUUID(),now=new Date().toISOString();
    await env.DB.prepare("INSERT INTO user_conversations(id,tenant_id,user_id,title,project_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?)").bind(id,p.tenantId,p.sub,String(d.title||"محادثة جديدة").slice(0,160),projectId,now,now).run();return json({id,title:d.title||"محادثة جديدة",status:"active",project_id:projectId,created_at:now},201);
   }
   const messages=path.match(/^\/api\/v1\/user\/conversations\/([a-f0-9-]{16,64})\/messages$/i);
   if(messages&&["GET","POST"].includes(request.method)){
    const conversationId=messages[1];if(!conversationId)return json({error:"CONVERSATION_NOT_FOUND"},404);
    const c=await env.DB.prepare("SELECT id FROM user_conversations WHERE id=? AND tenant_id=? AND user_id=?").bind(conversationId,p.tenantId,p.sub).first();if(!c)return json({error:"CONVERSATION_NOT_FOUND"},404);
    if(request.method==="GET"){const rows=await env.DB.prepare("SELECT id,content_text AS content,role,created_at FROM user_conversation_messages WHERE tenant_id=? AND conversation_id=? AND user_id=? AND role IN ('user','assistant') ORDER BY created_at ASC LIMIT 500").bind(p.tenantId,conversationId,p.sub).all();return json({messages:rows.results});}
    const d=await request.json() as {content?:string};if(typeof d.content!=="string"||!d.content.trim()||d.content.length>16000)return json({error:"INVALID_MESSAGE"},400);
    const id=crypto.randomUUID(),now=new Date().toISOString();await env.DB.batch([
     env.DB.prepare("INSERT INTO user_conversation_messages(id,tenant_id,conversation_id,user_id,role,content_text,created_at) VALUES(?,?,?,?,'user',?,?)").bind(id,p.tenantId,conversationId,p.sub,d.content,now),
     env.DB.prepare("UPDATE user_conversations SET updated_at=? WHERE id=? AND tenant_id=? AND user_id=?").bind(now,conversationId,p.tenantId,p.sub)
    ]);return json({id,created_at:now},201);
   }
   if(path==="/api/v1/user/channels/audit"&&request.method==="GET"){
    const rows=await env.DB.prepare("SELECT id,social_channel_id,audit_kind,findings_json,metrics_json,created_at FROM channel_audits WHERE tenant_id=? ORDER BY created_at DESC LIMIT 100").bind(p.tenantId).all();return json({audits:rows.results});
   }
   return json({error:"USER_ROUTE_NOT_FOUND"},404);
  }catch(e){return json({error:String((e as Error).message||"AUTH_REJECTED")},authStatus(e));}
 }
 return null;
}
