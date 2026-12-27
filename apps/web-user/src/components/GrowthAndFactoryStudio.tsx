"use client";

import React, { useMemo, useState } from "react";
import { AppFactoryEngine, type BuildVersion } from "../../../../packages/app-factory/src/builder-engine";
import { IndexingManager, generateMetaTags, generateRobotsTxt, generateSitemap, type SeoPage, type SiteConfig } from "../../../../packages/seo-engine/src/indexing-manager";
import { ChannelHealthAuditor, parseChannelInput, type ChannelMetrics, type ChannelPlatform, type ContentDialect } from "../../../../packages/channel-growth/src/auditor-recovery";
import { VideoPipelineAdapter, type VideoBrief, type VideoPipelineResult } from "../../../../packages/video-studio/src/pipeline-adapter";

type Tab = "factory" | "growth" | "schedule";
type Status = "LIVE" | "SANDBOX_MOCK" | "BETA_STAGING" | "LOCKED";
const platforms: ChannelPlatform[] = ["YouTube", "TikTok", "Instagram", "Facebook", "X", "LinkedIn"];
const factory = new AppFactoryEngine();
const seo = new IndexingManager();
const auditor = new ChannelHealthAuditor();
const video = new VideoPipelineAdapter();

const statusLabel: Record<Status, string> = {
  LIVE: "LIVE",
  SANDBOX_MOCK: "SANDBOX_MOCK",
  BETA_STAGING: "BETA_STAGING",
  LOCKED: "LOCKED"
};
const styles: Record<string, React.CSSProperties> = {
  shell: { minHeight: "100%", padding: 20, color: "#F5F1E8", background: "#070A12", direction: "rtl", fontFamily: "Inter, system-ui, sans-serif" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 20 },
  title: { color: "#D4AF37", margin: 0, fontSize: 24 },
  subtitle: { color: "#AEB8C8", margin: "8px 0 0", lineHeight: 1.7 },
  panel: { background: "rgba(18,25,40,.78)", border: "1px solid rgba(212,175,55,.24)", borderRadius: 16, padding: 16, marginBottom: 14, backdropFilter: "blur(14px)" },
  tabs: { display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  tab: { background: "#111827", border: "1px solid #354154", color: "#D7DCE5", borderRadius: 10, padding: "10px 14px", cursor: "pointer" },
  activeTab: { background: "#D4AF37", border: "1px solid #D4AF37", color: "#070A12", borderRadius: 10, padding: "10px 14px", cursor: "pointer", fontWeight: 800 },
  label: { display: "block", color: "#D4AF37", fontSize: 13, margin: "12px 0 6px" },
  input: { width: "100%", boxSizing: "border-box", padding: 11, borderRadius: 9, background: "#090F1B", border: "1px solid #354154", color: "#F5F1E8", outline: "none" },
  textarea: { width: "100%", minHeight: 112, boxSizing: "border-box", padding: 11, borderRadius: 9, background: "#090F1B", border: "1px solid #354154", color: "#F5F1E8", outline: "none", resize: "vertical" },
  button: { background: "#D4AF37", color: "#070A12", border: 0, borderRadius: 9, padding: "10px 15px", cursor: "pointer", fontWeight: 800, margin: "10px 6px 0 0" },
  secondary: { background: "#172033", color: "#D4AF37", border: "1px solid #665727", borderRadius: 9, padding: "10px 15px", cursor: "pointer", margin: "10px 6px 0 0" },
  muted: { color: "#9CA8B9", fontSize: 13, lineHeight: 1.7 },
  card: { background: "#0B1220", border: "1px solid #273449", borderRadius: 12, padding: 13, marginTop: 10 },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 10 },
  badge: { display: "inline-block", borderRadius: 999, border: "1px solid #8B7530", color: "#D4AF37", padding: "3px 9px", fontSize: 11, letterSpacing: ".03em" },
  error: { color: "#FF9C9C", background: "rgba(120,20,20,.18)", border: "1px solid #713B3B", padding: 10, borderRadius: 9, marginTop: 10 },
  success: { color: "#A9E6C1", background: "rgba(20,100,60,.14)", border: "1px solid #286747", padding: 10, borderRadius: 9, marginTop: 10 }
};

function StatusBadge({ status }: { status: Status }) {
  return <span style={styles.badge}>{statusLabel[status]}</span>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label style={styles.label}>{label}{children}</label>;
}

export default function GrowthAndFactoryStudio() {
  const [tab, setTab] = useState<Tab>("factory");
  const [projectName, setProjectName] = useState("مشروعي الجديد");
  const [projectDescription, setProjectDescription] = useState("موقع عربي سريع ومتجاوب يعرض الخدمات والمحتوى مع تجربة استخدام واضحة على الهاتف.");
  const [target, setTarget] = useState<"HTML" | "NEXT_PWA" | "API">("NEXT_PWA");
  const [versions, setVersions] = useState<BuildVersion[]>([]);
  const [selectedVersion, setSelectedVersion] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [seoOutput, setSeoOutput] = useState("");
  const [channelInput, setChannelInput] = useState("");
  const [topic, setTopic] = useState("");
  const [audience, setAudience] = useState("الجمهور المهتم");
  const [platform, setPlatform] = useState<ChannelPlatform>("YouTube");
  const [dialect, setDialect] = useState<ContentDialect>("EGYPTIAN_ARABIC");
  const [diagnosis, setDiagnosis] = useState<ReturnType<typeof auditor.diagnose> | null>(null);
  const [recovery, setRecovery] = useState<ReturnType<typeof auditor.recoveryPlan> | null>(null);
  const [contentPack, setContentPack] = useState<ReturnType<typeof auditor.createContentPack> | null>(null);
  const [videoResult, setVideoResult] = useState<VideoPipelineResult | null>(null);
  const [selectedPlatforms, setSelectedPlatforms] = useState<ChannelPlatform[]>(["YouTube", "TikTok", "Instagram"]);
  const [scheduleText, setScheduleText] = useState("");
  const [scheduleFormat, setScheduleFormat] = useState("9:16");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const activeVersion = useMemo(() => versions.find((item) => item.id === selectedVersion) ?? versions.at(-1) ?? null, [versions, selectedVersion]);
  const adaptedSchedule = useMemo(() => selectedPlatforms.map((item) => {
    const prefix: Record<ChannelPlatform, string> = { YouTube: "وصف الفيديو: ", TikTok: "مقدمة قصيرة: ", Instagram: "كابشن: ", Facebook: "منشور: ", X: "", LinkedIn: "ملخص مهني: " };
    const limit: Record<ChannelPlatform, number> = { YouTube: 5000, TikTok: 2200, Instagram: 2200, Facebook: 5000, X: 280, LinkedIn: 3000 };
    const text = prefix[item] + scheduleText.trim();
    return { platform: item, text: text.slice(0, limit[item]), truncated: text.length > limit[item] };
  }), [selectedPlatforms, scheduleText]);

  async function createProject() {
    setError(""); setMessage(""); setPreviewUrl(""); setSeoOutput("");
    try {
      const version = await factory.generate({
        id: "user-project", tenantId: "personal-session", projectId: "user-project",
        description: projectDescription, name: projectName, target, baseUrl: "https://preview.invalid", createdBy: "personal-user"
      });
      setVersions((current) => [...current, version]);
      setSelectedVersion(version.id);
      const preview = await factory.preview(version.projectId, version.id);
      setPreviewUrl(preview.previewUrl);
      setMessage("تم إنشاء إصدار ومعاينته في بيئة معزولة. لم يتم نشره للعامة.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر إنشاء المشروع."); }
  }

  async function rollback() {
    if (!activeVersion) return;
    setError(""); setMessage("");
    try {
      const restored = await factory.rollback(activeVersion.projectId, activeVersion.id, "personal-user");
      setVersions((current) => [...current, restored]);
      setSelectedVersion(restored.id);
      setMessage("تم إنشاء إصدار Rollback جديد في Development؛ لا يوجد تغيير على الإنتاج.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر تنفيذ Rollback."); }
  }

  async function runSeoAudit() {
    setError(""); setSeoOutput("");
    const config: SiteConfig = { origin: "https://preview.invalid", siteName: projectName, defaultLanguage: "ar", allowIndexing: false };
    const page: SeoPage = { url: "/", title: projectName, description: projectDescription, language: "ar", type: "website" };
    const report = await seo.audit({ config, pages: [page], links: [], vitals: [] });
    setSeoOutput([
      generateSitemap(config, [page]), generateRobotsTxt(config),
      generateMetaTags(page, config), "JSON-LD: " + JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: projectName, url: config.origin }),
      "الإصلاحات: " + (report.repairs.length ? report.repairs.map((item) => item.action).join(" | ") : "لا توجد إصلاحات مكتشفة في بيانات المعاينة.")
    ].join("\n\n"));
  }

  function runChannelAudit() {
    setError(""); setMessage("");
    try {
      const parsed = parseChannelInput(channelInput);
      if (parsed.kind === "URL") {
        setDiagnosis(null); setRecovery(null);
        setMessage("تم التعرف على رابط القناة. جلب البيانات الحية يحتاج OAuth وصلاحيات المنصة؛ التكامل حالياً BETA_STAGING ولا يتم إرسال أي طلب خارجي.");
        return;
      }
      const metrics = JSON.parse(channelInput) as ChannelMetrics;
      if (!metrics.platform || !metrics.channelId || typeof metrics.currentViews !== "number" || typeof metrics.baselineViews !== "number") throw new Error("أدخل بيانات قناة بصيغة JSON تشمل platform وchannelId وcurrentViews وbaselineViews.");
      const result = auditor.diagnose(metrics);
      setDiagnosis(result); setRecovery(auditor.recoveryPlan(result));
      setMessage("تم تحليل البيانات المدخلة محليًا بوضع SANDBOX_MOCK؛ لم يتم الاتصال بمنصة خارجية.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "بيانات القناة غير صالحة."); }
  }

  function generateContent() {
    setError("");
    if (topic.trim().length < 3) { setError("اكتب موضوعًا واضحًا لتوليد السكربت والكابشن."); return; }
    setContentPack(auditor.createContentPack({ platform, topic, audience, dialect }));
  }

  async function generateVideoPlan() {
    setError(""); setMessage(""); setVideoResult(null);
    try {
      const brief: VideoBrief = {
        id: "video-job-" + Date.now(), tenantId: "personal-session", projectId: "user-project",
        topic: topic || "فكرة محتوى جديدة", audience, language: dialect === "ENGLISH" ? "en" : dialect === "EGYPTIAN_ARABIC" ? "ar-EG" : "ar",
        durationSeconds: 30, voiceStyle: "HUMAN_NATURAL", avatarDescription: "شخصية كرتونية أصلية بتصميم مستقل"
      };
      const result = await video.run(brief);
      setVideoResult(result);
      setMessage("تم تجهيز مراحل الإنتاج في SANDBOX_MOCK. لا يوجد ملف فيديو نهائي أو اتصال بمزود مدفوع.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر تجهيز خط الإنتاج."); }
  }

  function togglePlatform(value: ChannelPlatform) {
    setSelectedPlatforms((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  }

  return (
    <main style={styles.shell}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>استوديو النمو ومصنع التطبيقات</h1>
          <p style={styles.subtitle}>مصنع مواقع وPWA، تشخيص القنوات، وخط إنتاج المحتوى — مع فصل واضح بين المحاكاة والتشغيل الحي.</p>
        </div>
        <div><StatusBadge status="SANDBOX_MOCK" /></div>
      </header>

      <section style={styles.panel}>
        <div style={styles.grid}>
          <div><strong>Billing Kill-Lock</strong><p><StatusBadge status="LOCKED" /> <span style={styles.muted}>المدفوع والـ fallback الصامت محظوران</span></p></div>
          <div><strong>النشر الخارجي</strong><p><StatusBadge status="LOCKED" /> <span style={styles.muted}>يتطلب ربطًا موثقًا وموافقة المالك</span></p></div>
          <div><strong>المعاينة والتوليد</strong><p><StatusBadge status="SANDBOX_MOCK" /> <span style={styles.muted}>بيانات محلية ومعزولة</span></p></div>
        </div>
      </section>

      <nav style={styles.tabs} aria-label="أقسام الاستوديو">
        <button style={tab === "factory" ? styles.activeTab : styles.tab} onClick={() => setTab("factory")}>مصنع المواقع والتطبيقات</button>
        <button style={tab === "growth" ? styles.activeTab : styles.tab} onClick={() => setTab("growth")}>استوديو الفيديو والقنوات</button>
        <button style={tab === "schedule" ? styles.activeTab : styles.tab} onClick={() => setTab("schedule")}>جدولة ونشر القنوات</button>
      </nav>

      {tab === "factory" && <section style={styles.panel}>
        <h2 style={styles.title}>مصنع المواقع والتطبيقات</h2>
        <Field label="اسم المشروع"><input style={styles.input} value={projectName} onChange={(event) => setProjectName(event.target.value)} /></Field>
        <Field label="وصف الموقع أو التطبيق"><textarea style={styles.textarea} value={projectDescription} onChange={(event) => setProjectDescription(event.target.value)} /></Field>
        <Field label="نوع المشروع"><select style={styles.input} value={target} onChange={(event) => setTarget(event.target.value as "HTML" | "NEXT_PWA" | "API")}><option value="NEXT_PWA">Next.js + PWA</option><option value="HTML">HTML مستقل</option><option value="API">API / TypeScript</option></select></Field>
        <button style={styles.button} onClick={createProject}>إنشاء إصدار ومعاينة معزولة</button>
        <button style={styles.secondary} onClick={runSeoAudit}>فحص SEO وإنشاء Meta + Sitemap</button>
        <div style={styles.card}>
          <strong>الإصدارات</strong>
          {versions.length === 0 && <p style={styles.muted}>لا توجد إصدارات بعد.</p>}
          {versions.map((version) => <div key={version.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 0", borderBottom: "1px solid #263244" }}>
            <button style={styles.secondary} onClick={() => setSelectedVersion(version.id)}>الإصدار {version.version} — {version.stage}</button>
            <StatusBadge status={version.status} />
          </div>)}
          {activeVersion && <p style={styles.muted}>الإصدار المحدد: {activeVersion.id} · {activeVersion.files.length} ملفات · {activeVersion.stage}</p>}
          <button style={styles.secondary} onClick={rollback} disabled={!activeVersion}>Rollback إلى نسخة جديدة</button>
          {previewUrl && <p style={styles.muted}>رابط المعاينة المعزولة: {previewUrl}</p>}
        </div>
        {seoOutput && <pre style={{ ...styles.card, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: "#C9D3E2" }}>{seoOutput}</pre>}
        <p style={styles.muted}>مسار النشر: Development → Sandbox → Staging → موافقة مالك موقعة + 2FA → Production. لا يوجد زر نشر مباشر للإنتاج في واجهة المستخدم.</p>
      </section>}

      {tab === "growth" && <section style={styles.panel}>
        <h2 style={styles.title}>استوديو الفيديو والقنوات</h2>
        <Field label="رابط القناة أو بياناتها (JSON)"><textarea style={styles.textarea} value={channelInput} onChange={(event) => setChannelInput(event.target.value)} placeholder='{"platform":"YouTube","channelId":"channel-1","periodDays":28,"impressions":10000,"views":1000,"ctr":0.02,"averageViewDurationSeconds":35,"averageVideoDurationSeconds":100,"retentionRate":0.28,"postsPublished":4,"expectedPosts":8,"followersGained":20,"copyrightFlags":0,"baselineViews":5000,"currentViews":3000}' /></Field>
        <button style={styles.button} onClick={runChannelAudit}>تشخيص القناة وخطة الإنقاذ</button>
        {diagnosis && <div style={styles.card}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong>تشخيص {diagnosis.platform}</strong><StatusBadge status={diagnosis.status} /></div>
          <p>التغير في المشاهدات: {diagnosis.viewChangePercent}% · مستوى الحالة: {diagnosis.severity} · مخاطر الحقوق: {diagnosis.copyrightRisk}</p>
          {diagnosis.causes.map((cause) => <p key={cause.code}><strong>{cause.code}</strong> — {cause.explanation}<br /><span style={styles.muted}>الإجراء: {cause.action}</span></p>)}
          {recovery && <><h3 style={styles.title}>خطة 7 أيام</h3>{recovery.sevenDay.map((item) => <p key={item.day}>اليوم {item.day}: {item.task} <span style={styles.muted}>— القياس: {item.successMetric}</span></p>)}<h3 style={styles.title}>خطة 30 يومًا</h3>{recovery.thirtyDay.map((item) => <p key={item.week}>الأسبوع {item.week}: {item.focus} <span style={styles.muted}>— {item.metric}</span></p>)}</>}
        </div>}
        <Field label="موضوع المحتوى"><input style={styles.input} value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="اكتب الفكرة أو الموضوع" /></Field>
        <Field label="الجمهور المستهدف"><input style={styles.input} value={audience} onChange={(event) => setAudience(event.target.value)} /></Field>
        <div style={styles.grid}>
          <Field label="المنصة"><select style={styles.input} value={platform} onChange={(event) => setPlatform(event.target.value as ChannelPlatform)}>{platforms.map((item) => <option key={item}>{item}</option>)}</select></Field>
          <Field label="اللهجة"><select style={styles.input} value={dialect} onChange={(event) => setDialect(event.target.value as ContentDialect)}><option value="EGYPTIAN_ARABIC">مصري</option><option value="MODERN_STANDARD_ARABIC">فصحى</option><option value="ENGLISH">إنجليزي</option></select></Field>
        </div>
        <button style={styles.button} onClick={generateContent}>توليد Hook وسكربت وكابشن وهاشتاجات</button>
        <button style={styles.secondary} onClick={generateVideoPlan}>تجهيز خط إنتاج الفيديو</button>
        {contentPack && <div style={styles.card}>
          <StatusBadge status={contentPack.status} />
          <h3 style={styles.title}>Hook</h3><p>{contentPack.hook}</p>
          <h3 style={styles.title}>السكريبت</h3><p style={{ whiteSpace: "pre-wrap" }}>{contentPack.script}</p>
          <h3 style={styles.title}>الكابشن</h3><p>{contentPack.caption}</p>
          <h3 style={styles.title}>الهاشتاجات</h3><p>{contentPack.hashtags.join(" ")}</p>
          <p style={styles.muted}>حالة الترند: {contentPack.trendHashtagStatus}. لا ندّعي أنها هاشتاجات رائجة لحظيًا دون بيانات منصة مباشرة.</p>
          <h3 style={styles.title}>اختبار A/B</h3>{contentPack.abTests.map((item) => <p key={item.variant}>نسخة {item.variant}: {item.title} — {item.thumbnailConcept}</p>)}
        </div>}
        {videoResult && <div style={styles.card}><strong>خط إنتاج الفيديو</strong><p><StatusBadge status={videoResult.status} /></p>{videoResult.outputs.map((item) => <p key={item.stage}>{item.stage}: {item.summary}</p>)}</div>}
      </section>}

      {tab === "schedule" && <section style={styles.panel}>
        <h2 style={styles.title}>جدولة ونشر القنوات</h2>
        <p style={styles.muted}>اختر المنصات لتكييف النص والأبعاد. لا يتم إرسال أو جدولة منشورات حقيقية من هذه الواجهة.</p>
        <div style={styles.grid}>{platforms.map((item) => <label key={item} style={styles.card}><input type="checkbox" checked={selectedPlatforms.includes(item)} onChange={() => togglePlatform(item)} /> {item}</label>)}</div>
        <Field label="نص المنشور"><textarea style={styles.textarea} value={scheduleText} onChange={(event) => setScheduleText(event.target.value)} placeholder="اكتب النص المراد تكييفه لكل منصة" /></Field>
        <Field label="الأبعاد"><select style={styles.input} value={scheduleFormat} onChange={(event) => setScheduleFormat(event.target.value)}><option value="9:16">عمودي 9:16 — فيديو قصير</option><option value="1:1">مربع 1:1</option><option value="4:5">عمودي 4:5</option><option value="16:9">أفقي 16:9</option></select></Field>
        <button style={styles.button} onClick={() => setMessage("تم إعداد معاينة محلية للنص والأبعاد للمنصات المختارة. لم يتم النشر.")}>معاينة التكييف</button>
        <div style={styles.card}>
          <div style={styles.grid}><div><strong>النشر التلقائي الخارجي</strong><p><StatusBadge status="LOCKED" /></p></div><div><strong>معاينة الجدولة</strong><p><StatusBadge status="SANDBOX_MOCK" /></p></div><div><strong>تكامل المنصات</strong><p><StatusBadge status="BETA_STAGING" /></p></div></div>
          <p style={styles.muted}>يتطلب النشر الخارجي OAuth ومفاتيح API موثقة، صلاحيات المنصة، مراجعة حقوق المحتوى، وموافقة المالك. لا يوجد Fallback إلى مزود مدفوع.</p>
          {scheduleText && <div><strong>معاينة النص المكيّف لكل منصة</strong>{adaptedSchedule.map((draft) => <div key={draft.platform} style={styles.card}><strong>{draft.platform}</strong><p>{draft.text}</p><p style={styles.muted}>الأبعاد: {scheduleFormat} {draft.truncated ? "· تم تقصير النص لحدود المعاينة" : ""}</p></div>)}</div>}
        </div>
      </section>}

      {message && <div style={styles.success} role="status">{message}</div>}
      {error && <div style={styles.error} role="alert">{error}</div>}
      <footer style={{ ...styles.panel, marginTop: 18 }}>
        <strong>حالة التشغيل</strong>
        <p style={styles.muted}>كل النتائج المعروضة هنا SANDBOX_MOCK ما لم تظهر شارة أخرى صراحةً. واجهة المستخدم لا تملك صلاحيات المالك ولا تستطيع توقيع موافقات أو فتح الفوترة.</p>
      </footer>
    </main>
  );
}
