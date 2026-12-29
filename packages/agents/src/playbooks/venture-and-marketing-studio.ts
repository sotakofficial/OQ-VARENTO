import type { PlaybookPack } from "./types";
export const ventureAndMarketingStudioPack = {
 id:"venture-and-marketing-studio",version:"1.0.0",title:"Venture & Marketing Studio",
 purpose:"استوديو منظم لبناء مشروع من الصفر وتسويقه بخطط قابلة للقياس والمراجعة.",
 ownerRoles:["Strategy Lead","Research Specialist","Marketing Lead","Owner"],
 learningObjectives:["الرؤية والمشكلة","شرائح العملاء","نموذج العمل والتسعير","تحليل المخاطر","رسائل القيمة","القنوات والحملات","اختبارات A/B"],
 workflow:[
  "وثّق الرؤية والرسالة والمشكلة والنتيجة التي يريد العميل تحقيقها.",
  "ابنِ شرائح العملاء واحتياجاتهم والبدائل ورحلة العميل ومصادر التحقق.",
  "حدد المنتج الأولي ونموذج الإيرادات والتسعير والتكلفة والهامش والافتراضات.",
  "حلل المنافسة والمخاطر القانونية والتشغيلية والمالية والاعتماديات.",
  "أنشئ خطة إطلاق مرحلية تشمل المالك والموارد والميزانية المفترضة وبوابات القبول.",
  "صغ رسائل قيمة حسب الشريحة والقناة واعتراضات العميل والدليل المتاح.",
  "خطط الحملات والقنوات والميزانيات والـCTA وأحداث التحويل دون تشغيل إعلانات فعلي.",
  "صمم اختبارات A/B بفرضية ومتغير واحد وعينة وفترة وشرط إيقاف."
 ],
 checks:[
  {id:"venture-customer",description:"شرائح واحتياجات مدعومة ببحث أو موسومة كافتراضات",required:true},
  {id:"venture-economics",description:"نموذج مالي معلن الافتراضات وغير مختلق",required:true},
  {id:"marketing-measurement",description:"كل حملة لها فرضية ومؤشر ومصدر قياس",required:true}
 ],
 defaultMode:"sandbox",externalExecution:false,status:"READY_FOR_REVIEW"
} as const satisfies PlaybookPack;
export const ventureProjectTemplate = ["vision","mission","problem","customer_segments","jobs_to_be_done","value_proposition","alternatives","business_model","pricing","cost_model","unit_economics","risk_register","launch_plan","owners","milestones","kpis","stop_conditions"] as const;
export const marketingCampaignTemplate = ["segment","positioning","value_message","proof","channel","campaign_objective","creative_variants","cta","ab_test_hypothesis","budget_assumptions","conversion_events","measurement_source","review_date"] as const;
