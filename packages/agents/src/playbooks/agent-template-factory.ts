import type { AgentBlueprint, PlaybookPack } from "./types";
export const agentTemplateFactoryPack = {
 id:"agent-template-factory",version:"1.0.0",title:"Agent, Template & Structured File Factory",
 purpose:"إنشاء مواصفات موظفين وقوالب ملفات مكتملة الحقول دون منح صلاحيات أو تشغيل تلقائي.",
 ownerRoles:["Workforce Lead","Template Architect","QA Auditor"],
 learningObjectives:["عقد الموظف","حدود المدخلات والمخرجات","حالة HOLD الافتراضية","قوالب المستندات","التحقق من الحقول"],
 workflow:[
  "حدد المعرف والاسم والقسم والهدف والمالك وإصدار المواصفة.",
  "حدد المدخلات المسموحة ومصادرها والمخرجات المتوقعة ومعايير القبول.",
  "سجل الأفعال المحظورة وأدوات مسموحة فارغة افتراضيًا وآلية التصعيد.",
  "اجعل autoExecute=false وdefaultMode=sandbox وstatus=HOLD افتراضيًا.",
  "تحقق من tenant isolation وسياسة الشخصية والمرجعيات وTTS عند اللزوم.",
  "أنشئ قوالب تقارير وجداول وخطط ومواصفات وحزم مراجعة مع قائمة حقول مطلوبة.",
  "ارفض القالب الناقص أو الذي يحتوي صلاحية تنفيذ أو تجاوز بوابة."
 ],
 checks:[
  {id:"factory-default-hold",description:"كل موظف جديد يبدأ HOLD وSandbox وبدون تنفيذ تلقائي",required:true},
  {id:"factory-required-fields",description:"كل حقول العقد والقالب الإلزامية مكتملة",required:true},
  {id:"factory-no-tools",description:"لا صلاحيات أدوات تلقائية أو تصعيد ذاتي",required:true}
 ],
 defaultMode:"sandbox",externalExecution:false,status:"READY_FOR_REVIEW"
} as const satisfies PlaybookPack;
export const REQUIRED_AGENT_TEMPLATE_FIELDS = ["id","codeName","department","mission","allowedInputs","expectedOutputs","forbiddenActions","allowedTools","tenantIsolation","defaultMode","autoExecute","holdState","qualityChecks","ownerApproval"] as const;
export const REQUIRED_DOCUMENT_FIELDS = {
 report:["title","owner","tenant_id","project_id","period","sources","findings","risks","recommendations","status"],
 plan:["objective","scope","milestones","owners","dependencies","budget_assumptions","risks","acceptance_criteria","approvals"],
 specification:["id","version","purpose","inputs","outputs","constraints","security","tests","hold_conditions"],
 reviewPack:["artifact_id","reviewer","checklist","evidence","findings","decision","hold_reasons","approval_reference"]
} as const;
export function validateRequiredFields(value:Readonly<Record<string,unknown>>,required:readonly string[]):string[] {
 return required.filter(field=>!(field in value)||value[field]===undefined||value[field]===null||value[field]==="");
}
export function createSafeAgentBlueprintDraft(input:Pick<AgentBlueprint,"id"|"codeName"|"department">):Pick<AgentBlueprint,"id"|"codeName"|"department"|"capabilities"|"executionLifecycle"|"holdState"> {
 return Object.freeze({...input,capabilities:Object.freeze({allowedDrafting:Object.freeze([] as string[]),forbiddenActions:Object.freeze(["direct_social_publishing","financial_transfers_or_payouts","scope_self_escalation","bypass_gate_a_or_gate_b","append_only_audit_log_mutation"]),autoExecute:false as const}),executionLifecycle:Object.freeze({defaultMode:"sandbox" as const,promotionRequirements:Object.freeze(["explicit_owner_or_ceo_approval","pass_gate_a_and_gate_b","step_up_auth_when_owner_route_touched"])}),holdState:Object.freeze({status:"HOLD" as const,defaultReasonCode:"NEW_AGENT_REQUIRES_REVIEW",blockingDependencies:Object.freeze([{key:"blueprint_review",state:"HOLD" as const,reason:"مواصفة الموظف الجديد تحتاج مراجعة واعتمادًا صريحًا."}]),auditOnBlock:"append_only_audit_log" as const})});
}
