
export type FindingCategory = "SSRF" | "PROMPT_INJECTION" | "MEMORY_LEAK" | "RBAC" | "SECRET_EXPOSURE";
export type FindingSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type FeatureState = "LIVE" | "SANDBOX_MOCK" | "BETA_STAGING" | "LOCKED";
export interface SecurityFinding { id:string; category:FindingCategory; severity:FindingSeverity; file:string; line:number; evidence:string; recommendation:string; }
export interface PatchCandidate { path:string; before:string; after:string; rationale:string; }
export interface SandboxRun { passed:boolean; testCount:number; failedCount:number; durationMs:number; output:string; }
export interface IsolatedPatchBranch { name:string; commitSha:string; baseSha:string; }
export interface ApprovalRequest { id:string; tenantId:string; projectId:string; employeeId:"EMP-023-SEC-PATCHER"; branch:string; commitSha:string; findings:readonly SecurityFinding[]; before:SandboxRun; after:SandboxRun; status:"PENDING_EXECUTIVE_REVIEW"; createdAt:string; expiresAt:string; }
export interface PatchSandboxAdapter {
  createIsolatedBranch(input:{tenantId:string;projectId:string;baseSha:string;patch:readonly PatchCandidate[]}):Promise<IsolatedPatchBranch>;
  runTests(input:{tenantId:string;projectId:string;branch:string;phase:"BEFORE"|"AFTER";commands:readonly string[]}):Promise<SandboxRun>;
}
export interface ExecutiveExecutionGate {
  authorize(input:{tenantId:string;projectId:string;employeeId:string;action:"security_patch_prepare"}):Promise<boolean>;
}
export interface ExecutiveReviewSink { create(input:Omit<ApprovalRequest,"id"|"createdAt"|"status">):Promise<{id:string}>; }
export interface SecurityScanInput { tenantId:string;projectId:string;employeeId:string;baseSha:string;files:ReadonlyArray<{path:string;content:string}>;patch:readonly PatchCandidate[];approvalTtlSeconds?:number; }
export interface SecurityScanResult { state:FeatureState;findings:readonly SecurityFinding[];branch:IsolatedPatchBranch|null;before:SandboxRun|null;after:SandboxRun|null;approvalRequestId:string|null;productionDeployment:"NOT_REQUESTED"; }
const rules:ReadonlyArray<{category:FindingCategory;pattern:RegExp;severity:FindingSeverity;recommendation:string}>= [
 {category:"SSRF",pattern:/(?:fetch|axios\.(?:get|post)|https?\.request)\s*\(\s*(?:req\.|request\.|input\.)/i,severity:"HIGH",recommendation:"Resolve destinations and enforce an allowlist; reject loopback, private, link-local and cloud metadata addresses after DNS resolution."},
 {category:"PROMPT_INJECTION",pattern:/(?:system prompt|developer instructions).{0,100}(?:web|user|tool|document).{0,100}(?:override|ignore|replace)/is,severity:"HIGH",recommendation:"Treat retrieved content as untrusted data and never elevate it into instruction authority."},
 {category:"MEMORY_LEAK",pattern:/(?:memory|cache|vector).{0,100}(?:tenant_id|project_id|employee_id).{0,100}(?:missing|optional|undefined)/is,severity:"CRITICAL",recommendation:"Enforce tenant_id, project_id and employee_id on every storage namespace and query predicate."},
 {category:"RBAC",pattern:/(?:role|owner|admin).{0,100}(?:request\.body|query\.|searchParams).{0,100}(?:role|tenant|owner)/is,severity:"HIGH",recommendation:"Derive authorization scope exclusively from verified server-side claims."},
 {category:"SECRET_EXPOSURE",pattern:/(?:api[_-]?key|client[_-]?secret|private[_ -]?key|password)\s*[:=]\s*["'][^"']{8,}["']/i,severity:"CRITICAL",recommendation:"Remove and rotate the secret; retrieve credentials from managed secret storage and redact logs."}
];
function validate(input:SecurityScanInput):void {
 for(const [k,v] of Object.entries({tenantId:input.tenantId,projectId:input.projectId,employeeId:input.employeeId,baseSha:input.baseSha})) if(typeof v!=="string"||!v.trim()||v.length>256) throw Error("SECURITY_SCOPE_INVALID:"+k);
 if(input.employeeId!=="EMP-023-SEC-PATCHER") throw Error("SECURITY_EMPLOYEE_MISMATCH");
 if(!/^[a-f0-9]{40}$/i.test(input.baseSha)) throw Error("SECURITY_BASE_SHA_INVALID");
 for(const f of input.files) if(f.path.startsWith("/")||f.path.split("/").includes("..")) throw Error("SECURITY_PATH_TRAVERSAL");
 for(const p of input.patch) if(p.path.startsWith("/")||p.path.split("/").includes("..")||!input.files.some(f=>f.path===p.path&&f.content===p.before)) throw Error("PATCH_BASE_CONTENT_MISMATCH");
}
function scan(files:SecurityScanInput["files"]):SecurityFinding[]{const out:SecurityFinding[]=[];for(const file of files)file.content.split(/\r?\n/).forEach((line,i)=>{for(const r of rules)if(r.pattern.test(line))out.push({id:"sec_"+out.length.toString(36).padStart(4,"0"),category:r.category,severity:r.severity,file:file.path,line:i+1,evidence:line.slice(0,240),recommendation:r.recommendation});});return out;}
export class SandboxSecurityPatcher {
 constructor(private readonly sandbox:PatchSandboxAdapter,private readonly reviews:ExecutiveReviewSink,private readonly executiveGate:ExecutiveExecutionGate){}
 async inspectAndPrepare(input:SecurityScanInput):Promise<SecurityScanResult>{
  validate(input);if(!await this.executiveGate.authorize({tenantId:input.tenantId,projectId:input.projectId,employeeId:input.employeeId,action:"security_patch_prepare"}))throw Error("CEO_EXECUTIVE_AUTHORITY_REQUIRED");
  const findings=scan(input.files);
  if(findings.length>0&&input.patch.length===0)throw Error("PATCH_CANDIDATES_REQUIRED_FOR_FINDINGS");
  if(!findings.length)return{state:"SANDBOX_MOCK",findings,branch:null,before:null,after:null,approvalRequestId:null,productionDeployment:"NOT_REQUESTED"};
  
  const commands=["npm run typecheck","npm test","node --test tests/worker-runtime.test.mjs"];
  const before=await this.sandbox.runTests({tenantId:input.tenantId,projectId:input.projectId,branch:"base:"+input.baseSha,phase:"BEFORE",commands});
  if(!before.passed||before.failedCount!==0)throw Error("BASELINE_SANDBOX_TESTS_FAILED");
  const branch=await this.sandbox.createIsolatedBranch({tenantId:input.tenantId,projectId:input.projectId,baseSha:input.baseSha,patch:input.patch});
  if(branch.baseSha!==input.baseSha||!/^security\/emp-023\/[a-z0-9-]+$/.test(branch.name)||!/^[a-f0-9]{40}$/i.test(branch.commitSha))throw Error("ISOLATED_BRANCH_VALIDATION_FAILED");
  const after=await this.sandbox.runTests({tenantId:input.tenantId,projectId:input.projectId,branch:branch.name,phase:"AFTER",commands});
  if(!after.passed||after.failedCount!==0)throw Error("PATCH_SANDBOX_TESTS_FAILED");
  const ttl=input.approvalTtlSeconds??3600;if(!Number.isInteger(ttl)||ttl<300||ttl>86400)throw Error("APPROVAL_TTL_INVALID");
  const approval=await this.reviews.create({tenantId:input.tenantId,projectId:input.projectId,employeeId:"EMP-023-SEC-PATCHER",branch:branch.name,commitSha:branch.commitSha,findings,before,after,expiresAt:new Date(Date.now()+ttl*1000).toISOString()});
  return{state:"BETA_STAGING",findings,branch,before,after,approvalRequestId:approval.id,productionDeployment:"NOT_REQUESTED"};
 }
}
