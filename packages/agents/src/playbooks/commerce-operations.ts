import type { PlaybookPack } from "./types";
export const commerceOperationsPack = {
 id:"commerce-operations",version:"1.0.0",title:"Commerce, Procurement & Contract Operations",
 purpose:"إعداد البيع والشراء والتوريد والتفاوض والعقود وقوائم الفحص دون إنشاء التزام أو معاملة مالية.",
 ownerRoles:["Commerce Specialist","Procurement Analyst","Legal Reviewer","Owner"],
 learningObjectives:["تحليل عروض الموردين","التكلفة الكلية والهامش","التفاوض وBATNA","فحص العقود","تسليم وقبول المورد"],
 workflow:[
  "عرّف الحاجة والمواصفات والكميات والجودة والموعد والميزانية كمدخلات موثقة.",
  "قارن العروض بالتكلفة الواصلة والجودة والضمان والتسليم وشروط الدفع ومخاطر الطرف المقابل.",
  "ابنِ ورقة تفاوض تشمل BATNA والهدف والحد الأدنى والتنازلات المسموحة ونقاط الانسحاب.",
  "راجع العقد: النطاق والتسليم والقبول والدفع والضرائب والملكية الفكرية والسرية والمسؤولية والإنهاء والاختصاص.",
  "أنشئ قائمة فحص للتوريد والاستلام والعيوب والمرتجعات وتسوية الفواتير.",
  "أوقف إصدار أمر شراء أو قبول عرض أو توقيع أو دفع حتى اعتماد بشري ومسار مزود موثّق."
 ],
 checks:[
  {id:"commerce-comparison",description:"المقارنة تستند إلى عروض ومواصفات قابلة للتحقق",required:true},
  {id:"commerce-contract",description:"تحديد البنود والمخاطر والاختصاص ومراجعة المختص",required:true},
  {id:"commerce-no-transaction",description:"لا شراء أو توقيع أو تحويل مالي تلقائي",required:true}
 ],
 defaultMode:"sandbox",externalExecution:false,status:"READY_FOR_REVIEW"
} as const satisfies PlaybookPack;
export const commerceChecklists = {
 supplier:["identity_verified","specification_match","landed_cost","quality_evidence","warranty","delivery_sla","payment_terms","counterparty_risk","human_approval"],
 salesQuote:["scope","deliverables","exclusions","currency","tax_treatment","validity","acceptance","cancellation","change_control","authorized_signatory"],
 contract:["parties","jurisdiction","scope","acceptance","payment","privacy","ip_license","liability","termination","disputes","legal_review"]
} as const;
