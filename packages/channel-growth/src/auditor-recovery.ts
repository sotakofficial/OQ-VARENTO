export type ChannelPlatform = "YouTube" | "TikTok" | "Instagram" | "Facebook" | "X" | "LinkedIn";
export type ContentDialect = "EGYPTIAN_ARABIC" | "MODERN_STANDARD_ARABIC" | "ENGLISH";
export type GrowthFeatureStatus = "LIVE" | "SANDBOX_MOCK" | "BETA_STAGING" | "LOCKED";
export interface ChannelMetrics { platform: ChannelPlatform; channelId: string; periodDays: number; impressions: number; views: number; ctr: number; averageViewDurationSeconds: number; averageVideoDurationSeconds: number; retentionRate: number; postsPublished: number; expectedPosts: number; followersGained: number; copyrightFlags: number; baselineViews: number; currentViews: number; title?: string; description?: string; recentTopics?: string[]; suppliedTrendingHashtags?: string[]; measuredAt?: string; }
export interface ChannelDiagnosis { platform: ChannelPlatform; status: GrowthFeatureStatus; viewChangePercent: number; severity: "HEALTHY" | "WATCH" | "DECLINING" | "CRITICAL"; causes: Array<{ code: string; impact: "HIGH" | "MEDIUM" | "LOW"; explanation: string; action: string }>; copyrightRisk: "LOW" | "MEDIUM" | "HIGH"; }
export interface RecoveryPlan { sevenDay: Array<{ day: number; task: string; successMetric: string }>; thirtyDay: Array<{ week: number; focus: string; metric: string }>; }
export interface ContentPack { platform: ChannelPlatform; dialect: ContentDialect; hook: string; script: string; caption: string; hashtags: string[]; abTests: Array<{ variant: "A" | "B"; title: string; thumbnailConcept: string; hypothesis: string }>; trendHashtagStatus: "USER_SUPPLIED_UNVERIFIED" | "TARGETED_SUGGESTIONS_ONLY"; status: GrowthFeatureStatus; }
const round = (n: number): number => Math.round(n * 10) / 10;
const clean = (v: string | undefined, fallback: string): string => (v ?? "").trim().slice(0, 1000) || fallback;
export class ChannelHealthAuditor {
  diagnose(metrics: ChannelMetrics): ChannelDiagnosis {
    const change = metrics.baselineViews > 0 ? round((metrics.currentViews - metrics.baselineViews) / metrics.baselineViews * 100) : 0;
    const completion = metrics.averageVideoDurationSeconds > 0 ? metrics.averageViewDurationSeconds / metrics.averageVideoDurationSeconds : 0;
    const causes: ChannelDiagnosis["causes"] = [];
    if (metrics.ctr < 0.025) causes.push({ code: "LOW_CTR", impact: "HIGH", explanation: "نسبة النقر أقل من 2.5%؛ التغليف لا يحول الظهور إلى مشاهدة.", action: "اختبر عنوانًا وصورة أوضح وأكثر تحديدًا دون تضليل." });
    if (metrics.retentionRate < 0.3 || completion < 0.3) causes.push({ code: "WEAK_RETENTION", impact: "HIGH", explanation: "الاحتفاظ أو نسبة إكمال المشاهدة منخفضة.", action: "ابدأ بالنتيجة أو السؤال، واحذف المقدمة الطويلة وحسّن الإيقاع." });
    if (metrics.postsPublished < metrics.expectedPosts) causes.push({ code: "PUBLISHING_GAP", impact: "MEDIUM", explanation: "وتيرة النشر أقل من الخطة المحددة.", action: "اعتمد جدولًا واقعيًا ثابتًا بدل النشر المتقطع." });
    if (metrics.copyrightFlags > 0) causes.push({ code: "COPYRIGHT_RISK", impact: "HIGH", explanation: "توجد إشارات حقوق نشر تحتاج مراجعة بشرية.", action: "راجع الصوت والصور والمقاطع والتراخيص قبل إعادة النشر." });
    if (metrics.title !== undefined && metrics.title.trim().length < 18) causes.push({ code: "WEAK_TITLE", impact: "MEDIUM", explanation: "العنوان قصير أو غير محدد.", action: "أضف الفائدة أو النتيجة أو الجمهور المستهدف." });
    if (metrics.description !== undefined && metrics.description.trim().length < 40) causes.push({ code: "THIN_DESCRIPTION", impact: "LOW", explanation: "الوصف لا يوضح السياق.", action: "أضف ملخصًا طبيعيًا وكلمات موضوعية ذات صلة." });
    const high = causes.filter((item) => item.impact === "HIGH").length;
    const severity = change <= -50 || high >= 2 ? "CRITICAL" : change <= -20 ? "DECLINING" : causes.length ? "WATCH" : "HEALTHY";
    return { platform: metrics.platform, status: "SANDBOX_MOCK", viewChangePercent: change, severity, causes, copyrightRisk: metrics.copyrightFlags > 1 ? "HIGH" : metrics.copyrightFlags === 1 ? "MEDIUM" : "LOW" };
  }
  recoveryPlan(diagnosis: ChannelDiagnosis): RecoveryPlan {
    const action = diagnosis.causes[0]?.action ?? "حافظ على الصيغة الناجحة واختبر تحسينًا واحدًا في كل مرة.";
    return {
      sevenDay: [
        { day: 1, task: "تدقيق آخر 10 منشورات ومقارنة CTR والاحتفاظ ومدة المشاهدة.", successMetric: "تحديد أكبر عاملين بالأرقام." },
        { day: 2, task: action, successMetric: "إصدار نسخة محسنة واحدة." },
        { day: 3, task: "إنتاج نسختين مختلفتين من Hook مع ثبات الموضوع.", successMetric: "نسختان قابلتان للاختبار." },
        { day: 4, task: "مراجعة حقوق الصوت والصور والمقاطع قبل النشر.", successMetric: "لا توجد مواد غير مرخصة." },
        { day: 5, task: "النشر في وقت يتوافق مع بيانات نشاط الجمهور المتاحة.", successMetric: "تسجيل وقت النشر والأداء." },
        { day: 6, task: "تحليل CTR والاحتفاظ ومدة المشاهدة وعدم الحكم من المشاهدات وحدها.", successMetric: "مؤشرات أداء مسجلة." },
        { day: 7, task: "اختيار النسخة الأفضل وتوثيق التعلم.", successMetric: "قرار مبني على عينة كافية." }
      ],
      thirtyDay: [
        { week: 1, focus: "تشخيص خط الأساس وتحسين التغليف والافتتاحية.", metric: "CTR والاحتفاظ مقابل خط الأساس." },
        { week: 2, focus: "تكرار الصيغ الناجحة واختبار موضوعات فرعية.", metric: "متوسط المشاهدة والمتابعون الجدد." },
        { week: 3, focus: "تحسين انتظام النشر وإعادة تكييف المحتوى لكل منصة.", metric: "الالتزام بالجدول ومعدل التفاعل." },
        { week: 4, focus: "توسيع الصيغ الفائزة وإيقاف الصيغ الضعيفة.", metric: "تغير الوصول والمشاهدات والاحتفاظ." }
      ]
    };
  }
  createContentPack(input: { platform: ChannelPlatform; topic: string; audience: string; dialect: ContentDialect; recentTopics?: string[]; suppliedTrendingHashtags?: string[] }): ContentPack {
    const topic = clean(input.topic, "الفكرة الرئيسية"), audience = clean(input.audience, "الجمهور المهتم بالموضوع");
    const hooks: Record<ContentDialect, string> = {
      EGYPTIAN_ARABIC: "عمرك سألت نفسك ليه " + topic + " مش بيجيب النتيجة اللي متوقعها؟",
      MODERN_STANDARD_ARABIC: "ما السبب الذي يجعل " + topic + " لا يحقق النتيجة المتوقعة؟",
      ENGLISH: "Here is why " + topic + " may not deliver the result you expect."
    };
    const call: Record<ContentDialect, string> = {
      EGYPTIAN_ARABIC: "اكتب رأيك وجرّب الخطوة وشاركنا النتيجة.",
      MODERN_STANDARD_ARABIC: "شارك رأيك وجرّب الخطوة ثم أخبرنا بالنتيجة.",
      ENGLISH: "Try the step and share what changed."
    };
    const captions: Record<ChannelPlatform, string> = {
      YouTube: topic + ": شرح عملي وخطوات واضحة. شاهد للنهاية وشارك سؤالك.",
      TikTok: topic + " في نقاط سريعة — احفظ الفيديو وجرّب الخطوة.",
      Instagram: topic + " بطريقة بسيطة. احفظ المنشور وشاركه.",
      Facebook: "خلينا نتكلم عن " + topic + ". ما أكثر تحدٍ تواجهه؟",
      X: topic + ": فكرة واحدة قابلة للتطبيق اليوم. ما رأيك؟",
      LinkedIn: "رؤية عملية حول " + topic + "، مع خطوة قابلة للقياس لـ" + audience + "."
    };
    const supplied = (input.suppliedTrendingHashtags ?? []).map((tag) => tag.trim()).filter((tag) => /^#[\p{L}\p{N}_]{2,40}$/u.test(tag)).slice(0, 8);
    const targeted = [topic, ...(input.recentTopics ?? []).slice(0, 2)].map((item) => "#" + item.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 24)).filter((tag) => tag.length > 2);
    const hashtags = [...new Set([...(supplied.length ? supplied : []), ...targeted])].slice(0, 10);
    return {
      platform: input.platform, dialect: input.dialect, hook: hooks[input.dialect],
      script: hooks[input.dialect] + "\n\nسنشرح الفكرة ببساطة، ونوضح خطأ شائعًا، ثم نقدم خطوة عملية يمكن لـ" + audience + " تطبيقها.\n\n" + call[input.dialect],
      caption: captions[input.platform], hashtags,
      abTests: [
        { variant: "A", title: topic + ": الدليل العملي خطوة بخطوة", thumbnailConcept: "لقطة واضحة مع عنصر بصري واحد وكلمتين كبيرتين", hypothesis: "وضوح الفائدة قد يرفع CTR." },
        { variant: "B", title: "3 أخطاء شائعة في " + topic + " وكيف تتجنبها", thumbnailConcept: "مقارنة قبل وبعد باستخدام عناصر أصلية", hypothesis: "صيغة الأخطاء قد تجذب جمهورًا يبحث عن حل." }
      ],
      trendHashtagStatus: supplied.length ? "USER_SUPPLIED_UNVERIFIED" : "TARGETED_SUGGESTIONS_ONLY", status: "SANDBOX_MOCK"
    };
  }
}
export function parseChannelInput(value: string): { kind: "URL" | "METRICS"; value: string } {
  const input = value.trim();
  if (/^https?:\/\//i.test(input)) return { kind: "URL", value: input };
  if (input.length < 10) throw new Error("CHANNEL_INPUT_TOO_SHORT");
  return { kind: "METRICS", value: input };
}
export const channelGrowthFeature = Object.freeze({ name: "Channel Health and Recovery", status: "SANDBOX_MOCK" as GrowthFeatureStatus });
