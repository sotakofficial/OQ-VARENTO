import { describe,expect,it,vi } from "vitest";
import { SandboxSecurityPatcher,type PatchSandboxAdapter,type ExecutiveReviewSink,type ExecutiveExecutionGate } from "../../packages/security/src/sandbox-patcher.js";

const sha="a".repeat(40);
function setup(){
 const calls:string[]=[];
 const sandbox:PatchSandboxAdapter={
  async runTests(input){calls.push("test:"+input.phase);return{passed:true,testCount:24,failedCount:0,durationMs:12,output:"all sandbox tests passed"};},
  async createIsolatedBranch(input){calls.push("branch:"+input.baseSha);return{name:"security/emp-023/patch-001",commitSha:"b".repeat(40),baseSha:input.baseSha};}
 };
 const reviews:ExecutiveReviewSink={async create(input){calls.push("executive-review:"+input.commitSha);return{id:"review-001"};}};
 const gate:ExecutiveExecutionGate={async authorize(){calls.push("ceo-authorized");return true;}};
 return{patcher:new SandboxSecurityPatcher(sandbox,reviews,gate),calls};
}
describe("EMP-023 sandbox security patcher",()=>{
 it("scans, tests before and after, and creates an executive review without deploying",async()=>{
  const {patcher,calls}=setup();
  const source="const response = await fetch(request.url);";
  const result=await patcher.inspectAndPrepare({tenantId:"tenant-a",projectId:"project-a",employeeId:"EMP-023-SEC-PATCHER",baseSha:sha,files:[{path:"src/unsafe.ts",content:source}],patch:[{path:"src/unsafe.ts",before:source,after:"const response = await fetch(allowlistedUrl);",rationale:"Constrain remote request target"}]});
  expect(result.state).toBe("BETA_STAGING");
  expect(result.findings.some(x=>x.category==="SSRF")).toBe(true);
  expect(calls).toEqual(["ceo-authorized","test:BEFORE","branch:"+sha,"test:AFTER","executive-review:"+"b".repeat(40)]);
  expect(result.approvalRequestId).toBe("review-001");
  expect(result.productionDeployment).toBe("NOT_REQUESTED");
 });
 it("rejects patch paths that do not match the reviewed source content",async()=>{
  const {patcher}=setup();
  await expect(patcher.inspectAndPrepare({tenantId:"tenant-a",projectId:"project-a",employeeId:"EMP-023-SEC-PATCHER",baseSha:sha,files:[{path:"src/a.ts",content:"safe"}],patch:[{path:"src/a.ts",before:"different",after:"safe",rationale:"test"}]})).rejects.toThrow("PATCH_BASE_CONTENT_MISMATCH");
 });
 it("rejects any failed baseline before creating a patch branch",async()=>{
  const sandbox:PatchSandboxAdapter={async runTests(){return{passed:false,testCount:2,failedCount:1,durationMs:4,output:"failed"};},async createIsolatedBranch(){throw Error("must not create branch");}};
  const reviews:ExecutiveReviewSink={async create(){throw Error("must not request review");}};
  const gate:ExecutiveExecutionGate={async authorize(){return true;}};
  const patcher=new SandboxSecurityPatcher(sandbox,reviews,gate);
  await expect(patcher.inspectAndPrepare({tenantId:"tenant-a",projectId:"project-a",employeeId:"EMP-023-SEC-PATCHER",baseSha:sha,files:[{path:"src/a.ts",content:"fetch(request.url)"}],patch:[{path:"src/a.ts",before:"fetch(request.url)",after:"fetch(safeUrl)",rationale:"safe"}]})).rejects.toThrow("BASELINE_SANDBOX_TESTS_FAILED");
 });
});

it("rejects EMP-023 direct execution without CEO mediation",async()=>{
 const {patcher}=setup();
 const denied:ExecutiveExecutionGate={async authorize(){return false;}};
 const blocked=new SandboxSecurityPatcher({async runTests(){throw Error("must not run");},async createIsolatedBranch(){throw Error("must not branch");}},{async create(){throw Error("must not review");}},denied);
 await expect(blocked.inspectAndPrepare({tenantId:"tenant-a",projectId:"project-a",employeeId:"EMP-023-SEC-PATCHER",baseSha:sha,files:[{path:"src/a.ts",content:"fetch(request.url)"}],patch:[{path:"src/a.ts",before:"fetch(request.url)",after:"fetch(safeUrl)",rationale:"safe"}]})).rejects.toThrow("CEO_EXECUTIVE_AUTHORITY_REQUIRED");
});
