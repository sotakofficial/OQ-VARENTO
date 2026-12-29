import type { PlaybookPack } from "./types";
export const workforceEnablementPack = {
  id:"workforce-enablement",version:"1.0.0",title:"23-Agent Workforce Enablement",
  purpose:"تعريف الأدوار وتدريبها وتوزيع العمل مع مراجعة بشرية ومنع تصعيد الصلاحيات.",
  ownerRoles:["Workforce Lead","QA Auditor","Owner"],
  learningObjectives:["عقد الدور والمدخلات والمخرجات","توزيع المهام بحسب التخصص","تقييم الجودة والتكلفة","التصعيد الآمن","اختبارات الانحدار"],
  workflow:[
    "استخدم registry-23.ts كمصدر وحيد لتعريف الموظفين وحالاتهم.",
    "أنشئ بطاقة دور تشمل المهمة والمدخلات والمخرجات والحدود ومؤشرات الجودة.",
    "قسّم العمل إلى مهام صغيرة مع مالك وtenant وموعد واعتماديات.",
    "ابدأ كل مهمة في Sandbox مع سجل أدلة ونسخة مخرجات.",
    "راجع المخرجات مستقلًا وفق rubric واختبارات adversarial وheld-out.",
    "لا تمنح أداة أو نطاقًا أو صلاحية عبر التدريب أو القالب؛ يتطلب ذلك مسار حوكمة منفصلًا واعتمادًا صريحًا."
  ],
  checks:[
    {id:"workforce-registry",description:"عدد الموظفين 23 وتطابق الرموز مع السجل المعتمد",required:true},
    {id:"workforce-no-escalation",description:"عدم توسيع الأدوات أو الصلاحيات تلقائيًا",required:true},
    {id:"workforce-owner-approval",description:"الاعتماد البشري مطلوب قبل أي فعل خارجي",required:true}
  ],
  defaultMode:"sandbox",externalExecution:false,status:"READY_FOR_REVIEW"
} as const satisfies PlaybookPack;
export const workforceDeliveryContract = ["task_id","tenant_id","project_id","agent_id","agent_version","inputs_and_sources","expected_artifact","acceptance_checks","risk_tier","hold_state","human_approver"] as const;
