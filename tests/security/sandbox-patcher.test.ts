import { describe,expect,it,vi } from "vitest";
import { SandboxSecurityPatcher,type PatchSandboxAdapter,type SecurityApprovalSink } from "../../packages/security/src/sandbox-patcher.js";

const sha="a".repeat(40);
function setup(){
 const calls:string[]=[];
 const sandbox:PatchSandboxAdapter={
  async runTests(input){calls.push("test:"+input.phase);return{passed:true,testCount:24,failedCount:0,durationMs:12,output:"all sandbox tests passed"};},
  async createIsolatedBranch(input){calls.push("branch:"+input.baseSha);return{name:"security/emp-023/patch-001",commitSha:"b".repeat(40),baseSha:input.baseSha};}
 };
 const approvals:SecurityApprovalSink={async create(input){calls.push("approval:"+input.commitSha);return{id:"approval-001"};}};
 return{patcher:new SandboxSecurityPatcher(sandbox,approvals),calls};
}
describe("EMP-023 sandbox security patcher",()=>{
 it("scans, tests before and after, and creates an owner approval without deploying",async()=>{
  const {patcher,calls}=setup();
  const source="const response = await fetch(request.url);";
  const result=await patcher.inspectAndPrepare({tenantId:"tenant-a",projectId:"project-a",employeeId:"EMP-023-SEC-PATCHER",baseSha:sha,files:[{path:"src/unsafe.ts",content:source}],patch:[{path:"src/unsafe.ts",before:source,after:"const response = await fetch(allowlistedUrl);",rationale:"Constrain remote request target"}]});
  expect(result.state).toBe("BETA_STAGING");
  expect(result.findings.some(x=>x.category==="SSRF")).toBe(true);
  expect(calls).toEqual(["test:BEFORE","branch:"+sha,"test:AFTER","approval:"+"b".repeat(40)]);
  expect(result.approvalRequestId).toBe("approval-001");
  expect(result.productionDeployment).toBe("NOT_REQUESTED");
 });
 it("rejects patch paths that do not match the reviewed source content",async()=>{
  const {patcher}=setup();
  await expect(patcher.inspectAndPrepare({tenantId:"tenant-a",projectId:"project-a",employeeId:"EMP-023-SEC-PATCHER",baseSha:sha,files:[{path:"src/a.ts",content:"safe"}],patch:[{path:"src/a.ts",before:"different",after:"safe",rationale:"test"}]})).rejects.toThrow("PATCH_BASE_CONTENT_MISMATCH");
 });
 it("rejects any failed baseline before creating a patch branch",async()=>{
  const sandbox:PatchSandboxAdapter={async runTests(){return{passed:false,testCount:2,failedCount:1,durationMs:4,output:"failed"};},async createIsolatedBranch(){throw Error("must not create branch");}};
  const approvals:SecurityApprovalSink={async create(){throw Error("must not request approval");}};
  const patcher=new SandboxSecurityPatcher(sandbox,approvals);
  await expect(patcher.inspectAndPrepare({tenantId:"tenant-a",projectId:"project-a",employeeId:"EMP-023-SEC-PATCHER",baseSha:sha,files:[{path:"src/a.ts",content:"fetch(request.url)"}],patch:[{path:"src/a.ts",before:"fetch(request.url)",after:"fetch(safeUrl)",rationale:"safe"}]})).rejects.toThrow("BASELINE_SANDBOX_TESTS_FAILED");
 });
});
