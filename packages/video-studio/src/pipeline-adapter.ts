import { getVoiceProductionInstruction, resolveZeroCostVoiceFallback, type ZeroCostVoiceFallback, type VoiceLength, type VideoOrientation } from "../../agents/src/voice-fallback-policy";
import { redactForOutput } from "../../security/src/secret-redaction";
export type VideoFeatureStatus = "LIVE" | "SANDBOX_MOCK" | "BETA_STAGING" | "LOCKED" | "HOLD_EXPORT";
export type VideoStage = "TREND_SCAN" | "SCRIPT" | "VOICEOVER" | "SCENES_AVATAR" | "CAPTIONS" | "THUMBNAILS" | "QUALITY_REVIEW";
export interface VideoBrief { id: string; tenantId: string; projectId: string; topic: string; audience: string; language: "ar-EG" | "ar" | "en"; durationSeconds: number; voiceStyle: "HUMAN_NATURAL" | "NARRATION"; avatarDescription: string; requestedVoiceProvider?: string; requestedVideoProvider?: string; realPersonReference?: boolean; rightsLicenseVerified?: boolean; voiceLength?: VoiceLength; orientation?: VideoOrientation; formalArabicRequested?: boolean; availableFreeVoiceFallbacks?: readonly ZeroCostVoiceFallback[]; }
export interface StageOutput { stage: VideoStage; status: VideoFeatureStatus; summary: string; artifacts: Array<{ kind: string; name: string; content: string }>; }
export interface VideoPipelineResult { id: string; briefId: string; status: VideoFeatureStatus; completedStages: VideoStage[]; outputs: StageOutput[]; blockedReasons: string[]; createdAt: string; }
export interface VideoProviderAdapter { readonly paid: boolean; readonly status: VideoFeatureStatus; generate(input: { stage: VideoStage; brief: VideoBrief; context: StageOutput[] }): Promise<StageOutput>; }
export interface TrendSource { discover(topic: string): Promise<{ signals: string[]; status: VideoFeatureStatus }>; }
export interface PipelineStore { save(result: VideoPipelineResult): Promise<void>; get(id: string): Promise<VideoPipelineResult | null>; }
export const VIDEO_POLICY = Object.freeze({ billingKillLock: true, paidFallbackAllowed: false, defaultStatus: "SANDBOX_MOCK" as VideoFeatureStatus, realPersonImitationRequiresLicense: true, automaticExternalPublishing: false });
const stages: VideoStage[] = ["TREND_SCAN", "SCRIPT", "VOICEOVER", "SCENES_AVATAR", "CAPTIONS", "THUMBNAILS", "QUALITY_REVIEW"];
const newId = (): string => "video-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
const clean = (v: string): string => v.replace(/[<>]/g, "").trim().slice(0, 2000);
export class VideoPolicyError extends Error { constructor(public readonly code: string, message: string) { super(message); this.name = "VideoPolicyError"; } }
export class InMemoryVideoStore implements PipelineStore {
  private readonly records = new Map<string, VideoPipelineResult>();
  async save(result: VideoPipelineResult): Promise<void> { this.records.set(result.id, structuredClone(result)); }
  async get(id: string): Promise<VideoPipelineResult | null> { return this.records.get(id) ?? null; }
}
export class MockTrendSource implements TrendSource {
  async discover(topic: string) { return { signals: ["موضوع مرتبط: " + topic, "زاوية تعليمية قصيرة", "سؤال شائع لدى الجمهور"], status: "SANDBOX_MOCK" as const }; }
}
export class MockVideoProvider implements VideoProviderAdapter {
  readonly paid = false; readonly status = "SANDBOX_MOCK" as const;
  async generate(input: { stage: VideoStage; brief: VideoBrief; context: StageOutput[] }): Promise<StageOutput> {
    const topic = clean(input.brief.topic);
    const voiceInstruction = getVoiceProductionInstruction({ length: input.brief.voiceLength || (input.brief.durationSeconds <= 60 ? "SHORT" : "LONG"), orientation: input.brief.orientation || "PORTRAIT", formalArabicRequested: input.brief.formalArabicRequested === true });
    const artifacts: Record<Exclude<VideoStage, "TREND_SCAN">, StageOutput> = {
      SCRIPT: { stage: "SCRIPT", status: this.status, summary: "Original script prepared.", artifacts: [{ kind: "script", name: "script.txt", content: "Hook: " + topic + " — إليك ما تحتاج معرفته.\n\nالمشكلة: لماذا يهم هذا الموضوع؟\n\nالحل: ثلاث نقاط عملية.\n\nالخاتمة: جرّب الخطوة وشارك النتيجة." }] },
      VOICEOVER: { stage: "VOICEOVER", status: this.status, summary: "Egyptian Arabic voice direction prepared; no external voice provider was called.", artifacts: [{ kind: "voiceover-script", name: "voiceover.txt", content: voiceInstruction + "\n\nيُسجل النص بصوت بشري طبيعي مع وقفات وتأكيدات مناسبة. استخدم صوتك أو مؤديًا مرخصًا." }] },
      SCENES_AVATAR: { stage: "SCENES_AVATAR", status: this.status, summary: "Original avatar storyboard generated without copying a real person.", artifacts: [{ kind: "storyboard", name: "storyboard.txt", content: "Scene 1: " + clean(input.brief.avatarDescription) + " introduces " + topic + ".\nScene 2: original visual demonstration.\nScene 3: recap and branded end card." }] },
      CAPTIONS: { stage: "CAPTIONS", status: this.status, summary: "Caption timing draft generated; human review required.", artifacts: [{ kind: "captions", name: "captions.srt", content: "1\n00:00:00,000 --> 00:00:04,000\n" + topic + "\n\n2\n00:00:04,000 --> 00:00:08,000\nثلاث نقاط عملية تساعدك على فهم الموضوع.\n" }] },
      THUMBNAILS: { stage: "THUMBNAILS", status: this.status, summary: "Three thumbnail concepts prepared without paid image providers.", artifacts: [
        { kind: "thumbnail-concept", name: "thumbnail-idea-1.txt", content: "Question-led thumbnail about " + topic + ", one focal subject and high contrast." },
        { kind: "thumbnail-concept", name: "thumbnail-idea-2.txt", content: "Three-step visual sequence for " + topic + "." },
        { kind: "thumbnail-concept", name: "thumbnail-idea-3.txt", content: "Before-and-after illustration using original assets." }
      ] },
      QUALITY_REVIEW: { stage: "QUALITY_REVIEW", status: this.status, summary: "Sandbox review complete; check rights and facts before publishing.", artifacts: [{ kind: "checklist", name: "review-checklist.txt", content: "Fact check; verify music and visual licenses; review captions; inspect original avatar; verify platform aspect ratio; obtain owner approval before external publishing." }] }
    };
    return artifacts[input.stage as Exclude<VideoStage, "TREND_SCAN">];
  }
}
export class MockProviderRegistry {
  readonly mock = new MockVideoProvider();
  resolve(providerName?: string): VideoProviderAdapter {
    if (providerName) throw new VideoPolicyError("PAID_OR_UNVERIFIED_PROVIDER_BLOCKED", "Only the free SANDBOX_MOCK provider is enabled while Billing Kill-Lock is active.");
    return this.mock;
  }
}
export class VideoPipelineAdapter {
  constructor(private readonly trendSource: TrendSource = new MockTrendSource(), private readonly providers: MockProviderRegistry = new MockProviderRegistry(), private readonly store: PipelineStore = new InMemoryVideoStore()) {}
  async run(brief: VideoBrief): Promise<VideoPipelineResult> {
    this.validate(brief);
    const id = newId(), outputs: StageOutput[] = [], blockedReasons: string[] = [];
    const trends = await this.trendSource.discover(clean(brief.topic));
    outputs.push({ stage: "TREND_SCAN", status: trends.status, summary: "Trend scan completed in mock mode.", artifacts: [{ kind: "trend-signals", name: "trend-signals.txt", content: trends.signals.join("\n") }] });
    const provider = this.providers.resolve();
    const voiceFallback = resolveZeroCostVoiceFallback(brief.availableFreeVoiceFallbacks ?? ["TEXT_AND_CAPTIONS"]);
    for (const stage of stages.slice(1)) {
      if (VIDEO_POLICY.billingKillLock && provider.paid) { blockedReasons.push("LOCKED_BY_BILLING_KILL_LOCK"); throw new VideoPolicyError("LOCKED_BY_BILLING_KILL_LOCK", "Paid audio/video providers are disabled."); }
      if (stage === "VOICEOVER" && voiceFallback === "HOLD_EXPORT") {
        const instruction = getVoiceProductionInstruction({ length: brief.voiceLength || (brief.durationSeconds <= 60 ? "SHORT" : "LONG"), orientation: brief.orientation || "PORTRAIT", formalArabicRequested: brief.formalArabicRequested === true });
        outputs.push({ stage: "VOICEOVER", status: "HOLD_EXPORT", summary: "All zero-cost voice alternatives are unavailable; export package prepared without paid or external execution.", artifacts: [
          { kind: "voiceover-script", name: "voiceover.txt", content: instruction + "\n\nالنص جاهز للتسجيل المحلي أو الاستكمال لاحقًا." },
          { kind: "hold-export-manifest", name: "hold-export-manifest.json", content: JSON.stringify({ status: "HOLD_EXPORT", reason: "NO_ZERO_COST_VOICE_FALLBACK", paidProviderActivated: false, externalPublication: false, preservedArtifacts: ["script.txt", "voiceover.txt", "captions.srt", "thumbnail-concepts", "platform-fit-metadata"], ownerApprovalRequiredToResume: true }) },
        ] });
        blockedReasons.push("VOICE_FALLBACKS_EXHAUSTED_HOLD_EXPORT");
        continue;
      }
      outputs.push(await provider.generate({ stage, brief, context: outputs }));
    }
    const result: VideoPipelineResult = { id, briefId: brief.id, status: blockedReasons.includes("VOICE_FALLBACKS_EXHAUSTED_HOLD_EXPORT") ? "HOLD_EXPORT" : outputs.every((item) => item.status === "LIVE") ? "LIVE" : "SANDBOX_MOCK", completedStages: outputs.map((item) => item.stage), outputs, blockedReasons, createdAt: new Date().toISOString() };
    const safeResult = redactForOutput(result) as VideoPipelineResult;
    await this.store.save(safeResult); return safeResult;
  }
  private validate(brief: VideoBrief): void {
    if (!brief.id.trim() || !brief.tenantId.trim() || !brief.projectId.trim()) throw new VideoPolicyError("TENANT_PROJECT_SCOPE_REQUIRED", "Tenant, project and job identifiers are required.");
    if (brief.topic.trim().length < 3 || brief.audience.trim().length < 2 || brief.avatarDescription.trim().length < 3) throw new VideoPolicyError("VIDEO_BRIEF_INVALID", "Topic, audience and original avatar description are required.");
    if (!Number.isFinite(brief.durationSeconds) || brief.durationSeconds <= 0) throw new VideoPolicyError("VIDEO_DURATION_INVALID", "A positive finite duration is required; no fixed maximum duration is imposed.");
    if (brief.realPersonReference && brief.rightsLicenseVerified !== true) throw new VideoPolicyError("REAL_PERSON_IMPERSONATION_BLOCKED", "Imitating a real person requires verified written authorization.");
    if (brief.requestedVoiceProvider || brief.requestedVideoProvider) throw new VideoPolicyError("PAID_OR_UNVERIFIED_PROVIDER_BLOCKED", "External providers are disabled in the default SANDBOX_MOCK pipeline.");
  }
}
export const videoStudioFeature = Object.freeze({ name: "Video Studio Pipeline", status: "SANDBOX_MOCK" as VideoFeatureStatus, billingKillLock: true });
