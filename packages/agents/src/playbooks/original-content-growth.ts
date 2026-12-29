import type { PlaybookPack } from "./types";
export const originalContentGrowthPack = {
 id:"original-content-growth",version:"1.0.0",title:"Original Content & Channel Growth Studio",
 purpose:"إعداد محتوى أصلي قابل للمراجعة وخطط نمو مبنية على بيانات حقيقية لا وعود انتشار.",
 ownerRoles:["Content & Reach Specialist","Scriptwriter","Channel QA Auditor","Rights Reviewer"],
 learningObjectives:["بحث الجمهور والترند","كتابة الاسكربت والكبشن","بناء مجموعات هاشتاج","تقويم النشر","قياس الاحتفاظ والريتش","مراجعة الأصالة والحقوق"],
 workflow:[
  "حدد الجمهور والمنصة ووعد المحتوى واللغة والمدة ومصادر الادعاءات.",
  "اكتب Hook ثم سياقًا وتدرجًا وقيمة موثقة وخاتمة ودعوة طبيعية للفعل.",
  "طابق الكبشن مع الفيديو الفعلي وأضف وصفًا مفهومًا وإتاحة نصية.",
  "أنشئ مجموعات هاشتاج مرتبطة بالموضوع والبحث؛ لا تصف وسمًا بأنه رائج دون دليل حديث.",
  "خطط الجدولة بالمنطقة الزمنية وحالة الأصل والحقوق والاعتماد.",
  "قارن النص والصورة والصوت بالمراجع المتاحة ووثّق المصدر والترخيص والتشابه.",
  "حلل impressions وCTR وretention وcompletion وshares وsaves عند توفر مصدر أصلي موصول.",
  "اعرض نسختين على الأقل في Sandbox وسجل الفرضية والمتغير وخط الأساس والنتيجة."
 ],
 checks:[
  {id:"growth-originality",description:"فحص التشابه والحقوق ومصدر الأصول مع مراجعة بشرية؛ لا ضمان آلي 100%",required:true},
  {id:"growth-metrics",description:"كل رقم مرتبط بمصدر وفترة قياس أو موسوم UNAVAILABLE",required:true},
  {id:"growth-rights",description:"عدم نشر مادة بحقوق غير واضحة",required:true},
  {id:"growth-no-publish",description:"لا نشر اجتماعي مباشر من الحزمة",required:true}
 ],
 defaultMode:"sandbox",externalExecution:false,status:"HOLD"
} as const satisfies PlaybookPack;
export const contentArtifactTemplate = ["audience","platform","brief","script","caption","hashtags","thumbnail_brief","asset_provenance","rights_evidence","similarity_review","schedule_proposal","variant_a","variant_b","metrics_source","approval_status"] as const;
