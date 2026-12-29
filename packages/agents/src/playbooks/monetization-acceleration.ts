import type { PlaybookPack } from "./types";
export const monetizationAccelerationPack = {
 id:"monetization-acceleration",version:"1.0.0",title:"Monetization Readiness & Acceleration",
 purpose:"تسريع الجاهزية عبر قوائم تحقق ومؤشرات تحويل دون تفعيل ربح أو دفع مباشر.",
 ownerRoles:["Monetization Analyst","Finance Operations Specialist","Owner"],
 learningObjectives:["فهم شروط أهلية المنصات","تحليل مسار التحويل","التحقق من السياسات","تقدير الإيراد دون ضمان","التحقق من إعدادات الدفع"],
 workflow:[
  "حدد المنصة والبلد ونوع الحساب والسياسة الحالية من مصدر رسمي مؤرخ.",
  "تحقق من شروط الأهلية وحالة الحساب والأصالة والجمهور والقيود الجغرافية.",
  "ارسم مسار التحويل ومصادر الزيارات والأحداث ومعدلات التحويل من بيانات متصلة.",
  "افصل التوقعات والافتراضات عن النتائج المحققة ولا تختلق CPM أو RPM أو عائدًا.",
  "راجع الهوية والضرائب ووسيلة الدفع من خلال مزود رسمي عند توفره.",
  "أبقِ التفعيل الفعلي والسحب والتحويلات في HOLD حتى موافقة المالك وتأكيد المزود."
 ],
 checks:[
  {id:"monetization-policy",description:"أهلية موثقة بسياسة رسمية حديثة",required:true},
  {id:"monetization-measurement",description:"المؤشرات من بيانات أصلية مع فترة وعينة",required:true},
  {id:"monetization-no-activation",description:"لا تفعيل ربح أو سحب أو تحويل مالي تلقائي",required:true}
 ],
 defaultMode:"sandbox",externalExecution:false,status:"HOLD"
} as const satisfies PlaybookPack;
export const monetizationReadinessChecklist = ["platform_policy_verified","account_standing_verified","originality_review_passed","audience_thresholds_verified","geography_eligible","identity_and_tax_verified","payout_provider_connected","owner_approval_recorded"] as const;
