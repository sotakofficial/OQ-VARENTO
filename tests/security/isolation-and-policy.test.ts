import { describe,expect,it } from "vitest";
import { MemoryWriteGuard,MemoryGuardError,semanticNamespace } from "../../packages/agents/src/triple-memory-guard.js";
import { assertApiPathForRole } from "../../packages/sdk/src/api-contracts.js";
import { enforceCentralPolicy } from "../../cloudflare/src/middleware/policy-and-auth.js";
const scope={tenantId:"tenant-a",projectId:"project-a",employeeId:"employee-a"};
const write={scope,layer:"SHORT_TERM" as const,key:"preference",value:"concise answers",source:"user_explicit" as const,sensitivity:"normal" as const,explicitConsent:true};
describe("P1 security isolation and policy",()=>{
 it("isolates tenant, project and employee dimensions",()=>{
  const base=semanticNamespace(scope);
  expect(semanticNamespace({...scope,tenantId:"tenant-b"})).not.toBe(base);
  expect(semanticNamespace({...scope,projectId:"project-b"})).not.toBe(base);
  expect(semanticNamespace({...scope,employeeId:"employee-b"})).not.toBe(base);
 });
 it("rejects user-owner IDOR route crossing",()=>{
  expect(()=>assertApiPathForRole("user","/api/v1/owner/approvals")).toThrow();
  expect(()=>assertApiPathForRole("owner","/api/v1/user/conversations")).toThrow();
 });
 it("rejects credentials before memory persistence",()=>{
  const guard=new MemoryWriteGuard();
  expect(()=>guard.inspect({...write,value:"api_key=sk-12345678901234567890"})).toThrowError(MemoryGuardError);
  expect(()=>guard.inspect({...write,value:"-----BEGIN PRIVATE KEY-----abc"})).toThrowError(MemoryGuardError);
 });
 it("blocks automatic memory writes from web, tools and model output",()=>{
  const guard=new MemoryWriteGuard();
  for(const source of ["web","tool","model"] as const) expect(()=>guard.inspect({...write,source})).toThrowError(/cannot be written to memory/i);
 });
 it("denies paid fallback with billing kill lock enabled",async()=>{
  const db={prepare(){return{bind(){return this;},async first(){return{value_json:JSON.stringify({mode:"free-only",paid_services_allowed:false,automatic_upgrades_allowed:false})};},async all(){return{results:[]};},async run(){return{success:true,meta:{changes:1}};}};}};
  const env={DB:db,BILLING_KILL_LOCK:"true",ALLOW_PAID_FALLBACK:"false"} as never;
  await expect(enforceCentralPolicy(env,"/api/v1/provider/fallback")).rejects.toMatchObject({code:"billing_kill_lock_active"});
 });
});
