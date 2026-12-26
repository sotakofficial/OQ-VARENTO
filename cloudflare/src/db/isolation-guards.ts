export interface TenantTriple {tenantId:string;projectId:string;employeeAgentId:string;}
export function assertTenantTriple(v:Partial<TenantTriple>):asserts v is TenantTriple {
  for(const [k,x] of Object.entries({tenantId:v.tenantId,projectId:v.projectId,employeeAgentId:v.employeeAgentId}))if(typeof x!=="string"||!x.trim()||x.length>128)throw new Error("ISOLATION_SCOPE_REQUIRED:"+k);
}
export async function assertProjectEmployeeScope(db:D1Database,s:TenantTriple):Promise<void>{
  assertTenantTriple(s);
  const [project,employee]=await Promise.all([
    db.prepare("SELECT id FROM projects WHERE id=? AND tenant_id=?").bind(s.projectId,s.tenantId).first(),
    db.prepare("SELECT id FROM agents WHERE id=? AND tenant_id=?").bind(s.employeeAgentId,s.tenantId).first(),
  ]);
  if(!project||!employee)throw new Error("CROSS_TENANT_OR_PROJECT_SCOPE_FORBIDDEN");
}
export async function readEmployeeMemories(db:D1Database,s:TenantTriple,limit=100):Promise<unknown[]>{
  await assertProjectEmployeeScope(db,s);
  const bounded=Math.max(1,Math.min(200,Math.trunc(limit)));
  const r=await db.prepare("SELECT id,tenant_id,project_id,employee_agent_id,memory_tier,namespace_key,content_text,sensitivity,consent_state,expires_at,created_at,updated_at FROM employee_memories WHERE tenant_id=? AND project_id=? AND employee_agent_id=? AND consent_state='approved' AND (expires_at IS NULL OR expires_at>?) ORDER BY updated_at DESC LIMIT ?").bind(s.tenantId,s.projectId,s.employeeAgentId,new Date().toISOString(),bounded).all();
  return r.results;
}
export async function writeEmployeeMemory(db:D1Database,s:TenantTriple,input:{id:string;tier:"short_term"|"semantic"|"episodic";namespace:string;content:string;sensitivity:"public"|"internal"|"confidential"|"restricted";sourceType:string;actorUserId:string|null;expiresAt?:string|null}):Promise<void>{
  await assertProjectEmployeeScope(db,s);
  if(!input.id||input.content.length>100_000||!input.namespace||input.namespace.length>256)throw new Error("MEMORY_INPUT_INVALID");
  await db.prepare("INSERT INTO employee_memories(id,tenant_id,project_id,employee_agent_id,memory_tier,namespace_key,content_text,sensitivity,source_type,consent_state,created_by,expires_at) VALUES(?,?,?,?,?,?,?,?,?,'approved',?,?)").bind(input.id,s.tenantId,s.projectId,s.employeeAgentId,input.tier,input.namespace,input.content,input.sensitivity,input.sourceType,input.actorUserId,input.expiresAt??null).run();
}
export async function assertMemoryEventScope(db:D1Database,s:TenantTriple,memoryId:string):Promise<void>{
  await assertProjectEmployeeScope(db,s);
  const m=await db.prepare("SELECT id FROM employee_memories WHERE id=? AND tenant_id=? AND project_id=? AND employee_agent_id=?").bind(memoryId,s.tenantId,s.projectId,s.employeeAgentId).first();
  if(!m)throw new Error("MEMORY_EVENT_SCOPE_MISMATCH");
}
