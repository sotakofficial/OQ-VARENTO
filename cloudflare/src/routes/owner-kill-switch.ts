import {authenticateRequest,requireFreshOwnerStepUp,type P0Env} from "../middleware/policy-and-auth";
const json=(v:unknown,s=200)=>Response.json(v,{status:s,headers:{"Cache-Control":"no-store"}});
export async function readGlobalKillSwitch(env:P0Env):Promise<boolean>{
 const kvValue=await env.GLOBAL_KILL_SWITCH?.get("enabled");
 if(kvValue==="true")return true;
 const row=await env.DB.prepare("SELECT value_json FROM system_settings WHERE key='global_kill_switch'").first<{value_json:string}>();
 if(!row||typeof row.value_json!=="string")return true;
 try{return JSON.parse(row.value_json).enabled!==false;}catch{return true;}
}
export async function handleOwnerKillSwitch(request:Request,env:P0Env):Promise<Response>{
 if(request.method!=="POST")return json({error:"METHOD_NOT_ALLOWED"},405);
 let p;try{p=await authenticateRequest(request,env,"owner");await requireFreshOwnerStepUp(p,env);}catch(e){return json({error:String((e as Error).message||"AUTH_REJECTED")},401);}
 let d:{enabled?:unknown};try{d=await request.json() as {enabled?:unknown};}catch{return json({error:"INVALID_JSON"},400);}
 if(typeof d.enabled!=="boolean")return json({error:"ENABLED_BOOLEAN_REQUIRED"},400);
 if(!d.enabled&&!await readGlobalKillSwitch(env))return json({ok:true,enabled:false,already_disabled:true});
 if(!d.enabled){
  const approvalId=String((d as {approvalId?:unknown}).approvalId||"");
  if(!/^[a-f0-9-]{16,64}$/i.test(approvalId))return json({error:"OWNER_APPROVAL_REQUIRED"},403);
  const approval=await env.DB.prepare("SELECT id FROM approvals WHERE id=? AND tenant_id=? AND action_type='global_kill_switch_release' AND status='approved' AND decided_by<>? AND requested_by=?").bind(approvalId,p.tenantId,p.sub,p.sub).first();
  if(!approval)return json({error:"DUAL_OWNER_APPROVAL_REQUIRED"},403);
  const now=new Date().toISOString(),value=JSON.stringify({enabled:false,actor:p.sub,approval_id:approvalId,changed_at:now});
  await env.DB.batch([
   env.DB.prepare("INSERT INTO system_settings(key,value_json,updated_at) VALUES('global_kill_switch',?,?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json,updated_at=excluded.updated_at").bind(value,now),
   env.DB.prepare("UPDATE agent_runtime_controls SET kill_switch_enabled=0,updated_at=?,updated_by=?").bind(now,p.sub),
   env.DB.prepare("INSERT INTO audit_events(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json,created_at) VALUES(?,?,?,'global_kill_switch_released','system','global',?,?)").bind(crypto.randomUUID(),p.tenantId,p.sub,JSON.stringify({approval_id:approvalId,dual_control:true}),now),
   env.DB.prepare("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json,created_at) VALUES(?,?,?,'global_kill_switch_released','system','global',?,?)").bind(crypto.randomUUID(),p.tenantId,p.sub,JSON.stringify({approval_id:approvalId,dual_control:true}),now)
  ]);
  await env.GLOBAL_KILL_SWITCH?.delete("enabled");
  return json({ok:true,enabled:false,approval_id:approvalId,changed_at:now});
 }
 const now=new Date().toISOString(),value=JSON.stringify({enabled:true,actor:p.sub,reason:"owner_emergency_stop",changed_at:now});
 await env.DB.batch([
  env.DB.prepare("INSERT INTO system_settings(key,value_json,updated_at) VALUES('global_kill_switch',?,?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json,updated_at=excluded.updated_at").bind(value,now),
  env.DB.prepare("UPDATE agent_runtime_controls SET kill_switch_enabled=1,updated_at=?,updated_by=?").bind(now,p.sub),
  env.DB.prepare("UPDATE agent_jobs SET status='cancelled',worker_id=NULL,lease_expires_at=NULL,last_error_code='global_kill_switch',updated_at=? WHERE status IN ('queued','scheduled','running')").bind(now),
  env.DB.prepare("UPDATE tasks SET status='cancelled',updated_at=? WHERE status IN ('queued','pending','running')").bind(now),
  env.DB.prepare("UPDATE manager_assignments SET status='cancelled',updated_at=? WHERE status IN ('queued','running')").bind(now),
  env.DB.prepare("INSERT INTO audit_events(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json,created_at) VALUES(?,?,?,'global_kill_switch_enabled','system','global',?,?)").bind(crypto.randomUUID(),p.tenantId,p.sub,JSON.stringify({enabled:true,queues_cancelled:true,worker_claims_blocked:true}),now),
  env.DB.prepare("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,resource_id,details_json,created_at) VALUES(?,?,?,'global_kill_switch_enabled','system','global',?,?)").bind(crypto.randomUUID(),p.tenantId,p.sub,JSON.stringify({enabled:true,queues_cancelled:true,worker_claims_blocked:true}),now)
 ]);
 await env.GLOBAL_KILL_SWITCH?.put("enabled","true");
 return json({ok:true,enabled:true,queue_state:"cancelled",new_dispatch:"blocked",changed_at:now});
}
