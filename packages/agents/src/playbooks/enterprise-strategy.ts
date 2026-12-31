import type { PlaybookPack } from "./types";
export const enterpriseStrategyPack = {
  id: "enterprise-strategy", version: "1.0.0", title: "Enterprise Strategy & Portfolio",
  purpose: "حوكمة الرؤية والاستراتيجية ومحفظة المشاريع والقرارات الاستثمارية دون ادعاء بيانات غير موثقة.",
  ownerRoles: ["Strategy Lead", "Owner", "Project Manager"],
  learningObjectives: ["صياغة الرؤية والقيمة", "تقسيم السوق والعملاء", "اقتصاديات الوحدة والتسعير", "المخاطر والحوكمة", "خطة الإطلاق والقياس"],
  workflow: [
    "وثّق الرؤية والمشكلة والنتيجة القابلة للقياس والأفق الزمني.",
    "حدد شرائح العملاء واحتياجاتهم وبدائلهم ومهمة العميل ومصادر الأدلة.",
    "صغ عرض القيمة والتميّز والافتراضات التي تحتاج تحققًا.",
    "ابنِ نموذج الإيرادات والتكاليف والهامش واقتصاديات الوحدة دون اختلاق أرقام.",
    "أنشئ سجل مخاطر واحتمال/أثر ومالك تخفيف واعتماديات وخطة توقف.",
    "قسّم الإطلاق إلى مراحل ببوابات قبول ومؤشرات أداء وخطة مراجعة."
  ],
  checks: [
    {id:"strategy-evidence",description:"كل افتراض سوقي أو مالي موسوم بمصدر أو كافتراض غير متحقق",required:true},
    {id:"strategy-risk",description:"وجود مخاطر ومالكين وشروط إيقاف",required:true},
    {id:"strategy-kpi",description:"تعريف مؤشرات ومصدر قياس وفترة وخط أساس",required:true}
  ],
  defaultMode:"sandbox", externalExecution:false, status:"READY_FOR_REVIEW"
} as const satisfies PlaybookPack;
export const enterpriseStrategyTemplates = {
  projectBrief: ["vision","problem","customer_segments","value_proposition","alternatives","pricing_model","unit_economics","risks","launch_stages","kpis","assumptions","approvals"],
  marketingBrief: ["audience","positioning","message_pillars","channels","campaigns","creative_variants","ab_test_hypothesis","budget_assumptions","conversion_events","measurement_window","stop_conditions"]
} as const;
