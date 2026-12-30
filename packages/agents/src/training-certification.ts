/**
 * Tenant-isolated, sandbox-only training and certification contracts.
 * Source collection is read-only; network retrieval is deliberately disabled.
 */
export const TRAINING_SECTORS = [
  { key: "strategy_governance", title: "الاستراتيجية والحوكمة", sourceNames: ["McKinsey", "Bain", "HBR", "ISO 9001"], sourceRefs: ["https://www.mckinsey.com/", "https://www.bain.com/", "https://hbr.org/", "https://www.iso.org/"] },
  { key: "project_risk", title: "إدارة المشاريع والمخاطر", sourceNames: ["PMI", "Scrum", "ISO 31000"], sourceRefs: ["https://www.pmi.org/", "https://scrumguides.org/", "https://www.iso.org/"] },
  { key: "people_teams", title: "الموارد البشرية وبناء الفرق", sourceNames: ["SHRM", "Google re:Work"], sourceRefs: ["https://www.shrm.org/", "https://rework.withgoogle.com/"] },
  { key: "finance_audit", title: "المالية والمحاسبة والتدقيق", sourceNames: ["IFRS", "GAAP/FASB", "IIA"], sourceRefs: ["https://www.ifrs.org/", "https://www.fasb.org/", "https://www.theiia.org/"] },
  { key: "procurement_supply", title: "المشتريات وسلاسل الإمداد", sourceNames: ["CIPS", "SCOR", "Incoterms"], sourceRefs: ["https://www.cips.org/", "https://www.ascm.org/", "https://iccwbo.org/"] },
  { key: "operations_quality", title: "العمليات والجودة", sourceNames: ["Lean Six Sigma", "Toyota Production System"], sourceRefs: ["https://asq.org/", "https://global.toyota/en/company/vision-and-philosophy/production-system/"] },
  { key: "marketing_growth_ads", title: "التسويق والنمو والإعلانات", sourceNames: ["Google", "Meta", "HubSpot", "IAB"], sourceRefs: ["https://www.google.com/", "https://www.facebook.com/business/", "https://www.hubspot.com/", "https://www.iab.com/"] },
  { key: "content_channels", title: "المحتوى وإدارة القنوات", sourceNames: ["YouTube", "Meta", "TikTok", "SEO"], sourceRefs: ["https://support.google.com/youtube/", "https://www.facebook.com/business/", "https://www.tiktok.com/business/", "https://developers.google.com/search/"], scopeNotes: "Hashtag strategy and anti-spam mention/group participation plans are draft-only; all external mentions and group actions remain HOLD." },
  { key: "sales_negotiation", title: "المبيعات والتفاوض", sourceNames: ["Salesforce", "HubSpot", "SPIN"], sourceRefs: ["https://www.salesforce.com/", "https://www.hubspot.com/", "https://www.huthwaiteinternational.com/"] },
  { key: "customer_reputation", title: "خدمة العملاء والسمعة", sourceNames: ["CXPA", "ITIL"], sourceRefs: ["https://www.cxpa.org/", "https://www.peoplecert.org/"] },
  { key: "software_cloud", title: "هندسة البرمجيات والسحابة", sourceNames: ["Cloudflare", "MDN", "W3C"], sourceRefs: ["https://developers.cloudflare.com/", "https://developer.mozilla.org/", "https://www.w3.org/"] },
  { key: "cybersecurity_privacy", title: "الأمن السيبراني والخصوصية", sourceNames: ["OWASP", "NIST", "ISO 27001"], sourceRefs: ["https://owasp.org/", "https://www.nist.gov/", "https://www.iso.org/"] },
  { key: "data_analytics", title: "البيانات والتحليلات", sourceNames: ["GA4", "DAMA"], sourceRefs: ["https://developers.google.com/analytics", "https://www.dama.org/"] },
  { key: "legal_ip", title: "الشؤون القانونية والملكية", sourceNames: ["WIPO", "Official legal references"], sourceRefs: ["https://www.wipo.int/", "https://www.gov.uk/"] },
  { key: "research_verification", title: "البحث والتحقق", sourceNames: ["Poynter", "IFCN"], sourceRefs: ["https://www.poynter.org/", "https://ifcncodeofprinciples.poynter.org/"] },
  { key: "independent_audit", title: "المراجعة المزدوجة والتدقيق", sourceNames: ["ISO 19011", "5 Whys"], sourceRefs: ["https://www.iso.org/"] },
  { key: "uncertainty_crisis", title: "القرار تحت عدم اليقين والأزمات", sourceNames: ["ISO 22301", "NIST Incident Response"], sourceRefs: ["https://www.iso.org/", "https://www.nist.gov/"] },
  { key: "behavioral_economics", title: "الاقتصاد السلوكي والانتشار", sourceNames: ["Behavioral science research", "Academic publications"], sourceRefs: ["https://www.behavioraleconomics.com/", "https://www.nature.com/"] },
  { key: "localization_language", title: "التوطين الثقافي واللغوي", sourceNames: ["W3C i18n", "ISO 17100"], sourceRefs: ["https://www.w3.org/International/", "https://www.iso.org/"] },
  { key: "experimentation_ab", title: "التجارب واختبارات A/B", sourceNames: ["Google", "Microsoft experimentation"], sourceRefs: ["https://developers.google.com/optimization", "https://www.microsoft.com/en-us/research/"] },
  { key: "ai_eval_redteam", title: "تقييم الذكاء الاصطناعي وRed Teaming", sourceNames: ["NIST AI RMF", "OWASP LLM"], sourceRefs: ["https://www.nist.gov/itl/ai-risk-management-framework", "https://owasp.org/www-project-top-10-for-large-language-model-applications/"] },
  { key: "design_ui_ux", title: "التصميم وUI/UX", sourceNames: ["Apple HIG", "Material 3", "WCAG"], sourceRefs: ["https://developer.apple.com/design/human-interface-guidelines/", "https://m3.material.io/", "https://www.w3.org/WAI/standards-guidelines/wcag/"] },
  { key: "knowledge_management", title: "إدارة المعرفة", sourceNames: ["ISO 30401"], sourceRefs: ["https://www.iso.org/"] },
  { key: "ethics_sustainability", title: "الأخلاقيات والاستدامة", sourceNames: ["ISO 26000"], sourceRefs: ["https://www.iso.org/"] },
  { key: "innovation_radar", title: "رادار التطورات والاختبار الذاتي المستمر", sourceNames: ["ISO 56002"], sourceRefs: ["https://www.iso.org/"] },
] as const;

export type TrainingSectorKey = typeof TRAINING_SECTORS[number]["key"];
export type TrainingQueueState = "DRAFT" | "IN_GATE" | "CERTIFIED" | "RETRY";
export type TrainingSourceStatus = "VERIFIED" | "UNVERIFIED";
export type ReviewResult = "PENDING" | "PASS" | "FAIL";
export interface TrainingTenantContext { readonly tenantId: string; readonly verifiedJwt: true; readonly sandbox: true; }
export interface TrainingQueueDraft {
  readonly id: string; readonly tenantId: string; readonly sectorKey: TrainingSectorKey;
  readonly sourceRef: string | null; readonly sourceStatus: TrainingSourceStatus;
  readonly createdAt: string;
}
export interface TrainingGateDecision {
  readonly tenantId: string; readonly queueId: string; readonly to: TrainingQueueState;
  readonly reasonCode?: string; readonly reviewerOne: ReviewResult; readonly reviewerTwo: ReviewResult;
  readonly adversarialReview: ReviewResult; readonly intentionalErrorSuitePassed: boolean;
  readonly certificationExpiresAt?: string; readonly developmentRef?: string; readonly now: string;
}
export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ meta?: { changes?: number } }>;
}
export interface TrainingD1Database { prepare(sql: string): D1Statement; }

export const TRAINING_EXECUTION_POLICY = Object.freeze({
  environment: "SANDBOX", sourceAccess: "READ_ONLY", networkFetchEnabled: false,
  externalSideEffects: "HOLD", employeeDirectTools: false, tenantIsolation: "STRICT",
});
export const TRAINING_RADAR_POLICY = Object.freeze({
  enabled: false, mode: "ALLOWLIST_RATE_LIMIT_SANDBOX_HOLD",
  allowlistedDomains: Object.freeze([
    "mckinsey.com","bain.com","hbr.org","iso.org","pmi.org","scrumguides.org","shrm.org","rework.withgoogle.com",
    "ifrs.org","fasb.org","theiia.org","cips.org","ascm.org","iccwbo.org","asq.org","global.toyota",
    "google.com","facebook.com","hubspot.com","iab.com","support.google.com","tiktok.com","developers.google.com",
    "salesforce.com","huthwaiteinternational.com","cxpa.org","peoplecert.org","developers.cloudflare.com","developer.mozilla.org",
    "w3.org","owasp.org","nist.gov","dama.org","wipo.int","gov.uk","poynter.org","behavioraleconomics.com","nature.com",
    "microsoft.com","developer.apple.com","m3.material.io",
  ]),
  rateLimit: Object.freeze({ perDomainPerMinute: 1, perTenantPerHour: 10, perTenantPerDay: 20, concurrentPerTenant: 1 }),
  networkFetch: "HOLD",
});

const sectorKeys = new Set<string>(TRAINING_SECTORS.map((sector) => sector.key));
const safeRef = /^https:\/\/[a-z0-9.-]+\/[A-Za-z0-9._~!$&'()*+,;=:@%/?#-]*$/i;
const safeCode = /^[A-Z0-9_:-]{2,80}$/;
function requireTenant(context: TrainingTenantContext, tenantId: string): void {
  if (!context || context.verifiedJwt !== true || context.sandbox !== true || !context.tenantId || context.tenantId !== tenantId) {
    throw new Error("TRAINING_TENANT_SCOPE_DENIED");
  }
}
export function validateTrainingQueueDraft(input: TrainingQueueDraft): void {
  if (!input.id || !input.tenantId || !sectorKeys.has(input.sectorKey)) throw new Error("TRAINING_QUEUE_DRAFT_INVALID");
  if (input.sourceRef !== null && !safeRef.test(input.sourceRef)) throw new Error("TRAINING_SOURCE_REF_INVALID");
  if (input.sourceRef) { const host=input.sourceRef.match(/^https:\/\/([^/:?#]+)/i)?.[1]?.toLowerCase(); if (!host || !TRAINING_RADAR_POLICY.allowlistedDomains.some(domain => host===domain || host.endsWith("." + domain))) throw new Error("TRAINING_SOURCE_DOMAIN_NOT_ALLOWLISTED"); }
  if (input.sourceStatus === "VERIFIED" && !input.sourceRef) throw new Error("TRAINING_VERIFIED_SOURCE_REQUIRED");
  if (!Number.isFinite(Date.parse(input.createdAt))) throw new Error("TRAINING_TIMESTAMP_INVALID");
}
export function validateTrainingGateDecision(input: TrainingGateDecision, sourceStatus: TrainingSourceStatus): void {
  if (!input.tenantId || !input.queueId || !Number.isFinite(Date.parse(input.now))) throw new Error("TRAINING_GATE_INPUT_INVALID");
  if (![input.reviewerOne,input.reviewerTwo,input.adversarialReview].every((x) => ["PENDING","PASS","FAIL"].includes(x))) throw new Error("TRAINING_REVIEW_RESULT_INVALID");
  if (input.to === "RETRY" && (!input.reasonCode || !safeCode.test(input.reasonCode))) throw new Error("TRAINING_RETRY_REASON_REQUIRED");
  if (input.to === "CERTIFIED") {
    if (sourceStatus !== "VERIFIED" || input.reviewerOne !== "PASS" || input.reviewerTwo !== "PASS" ||
        input.adversarialReview !== "PASS" || input.intentionalErrorSuitePassed !== true) throw new Error("TRAINING_CERTIFICATION_GATE_FAILED");
    if (!input.certificationExpiresAt || !Number.isFinite(Date.parse(input.certificationExpiresAt)) ||
        Date.parse(input.certificationExpiresAt) <= Date.parse(input.now)) throw new Error("TRAINING_CERTIFICATION_EXPIRY_REQUIRED");
  }
}

export class D1TrainingCertificationQueue {
  constructor(private readonly db: TrainingD1Database) {}
  async enqueue(context: TrainingTenantContext, draft: TrainingQueueDraft): Promise<void> {
    requireTenant(context, draft.tenantId); validateTrainingQueueDraft(draft);
    await this.db.prepare("INSERT INTO tenant_training_queue (id,tenant_id,sector_key,status,source_ref,source_status,created_at,updated_at) VALUES (?,?,?,'DRAFT',?,?,?,?)")
      .bind(draft.id,draft.tenantId,draft.sectorKey,draft.sourceRef,draft.sourceStatus,draft.createdAt,draft.createdAt).run();
  }
  async transition(context: TrainingTenantContext, decision: TrainingGateDecision): Promise<void> {
    requireTenant(context, decision.tenantId);
    const row = await this.db.prepare("SELECT status,source_status,certification_expires_at FROM tenant_training_queue WHERE tenant_id=? AND id=?")
      .bind(decision.tenantId,decision.queueId).first<{status:TrainingQueueState;source_status:TrainingSourceStatus;certification_expires_at:string|null}>();
    if (!row) throw new Error("TRAINING_QUEUE_ITEM_NOT_FOUND");
    const allowed = (row.status === "DRAFT" && decision.to === "IN_GATE") ||
      (row.status === "IN_GATE" && (decision.to === "CERTIFIED" || decision.to === "RETRY")) ||
      (row.status === "RETRY" && decision.to === "DRAFT") || (row.status === "CERTIFIED" && decision.to === "RETRY" && ((decision.reasonCode === "CERTIFICATION_EXPIRED" && !!row.certification_expires_at && Date.parse(row.certification_expires_at) <= Date.parse(decision.now)) || (decision.reasonCode === "NEW_DEVELOPMENT_DETECTED" && !!decision.developmentRef && safeRef.test(decision.developmentRef))));
    if (!allowed) throw new Error("TRAINING_GATE_TRANSITION_INVALID");
    validateTrainingGateDecision(decision,row.source_status);
    const result = await this.db.prepare("UPDATE tenant_training_queue SET status=?,last_reason_code=?,development_ref=?,reviewer_one_result=?,reviewer_two_result=?,adversarial_review_result=?,intentional_error_suite_passed=?,certification_expires_at=?,updated_at=? WHERE tenant_id=? AND id=? AND status=?")
      .bind(decision.to,decision.reasonCode ?? null,decision.developmentRef ?? null,decision.reviewerOne,decision.reviewerTwo,decision.adversarialReview,decision.intentionalErrorSuitePassed?1:0,decision.certificationExpiresAt ?? null,decision.now,decision.tenantId,decision.queueId,row.status).run();
    if (Number(result.meta?.changes ?? 0) !== 1) throw new Error("TRAINING_GATE_CONCURRENT_UPDATE");
  }
  async listTenant(context: TrainingTenantContext, tenantId: string): Promise<readonly Record<string, unknown>[]> {
    requireTenant(context,tenantId);
    const statement = this.db.prepare("SELECT id,sector_key,status,source_ref,source_status,last_reason_code,certification_expires_at,created_at,updated_at FROM tenant_training_queue WHERE tenant_id=? ORDER BY created_at DESC").bind(tenantId);
    const rows = await (statement as D1Statement & { all?: <T>() => Promise<{results:T[]}> }).all?.<Record<string,unknown>>();
    return Object.freeze(rows?.results ?? []);
  }
}
