export type PlatformCapabilityState = "sandbox_mock" | "contract_only" | "connected" | "locked";
export type PlatformCapabilityId =
  | "code.develop"
  | "code.test"
  | "browser.read"
  | "browser.write"
  | "brand.design"
  | "campaigns.manage"
  | "partnerships.crm"
  | "commerce.catalog"
  | "video.compose"
  | "content.schedule"
  | "content.publish"
  | "commerce.purchase"
  | "finance.payout";

export interface PlatformCapabilityDefinition {
  readonly id: PlatformCapabilityId;
  readonly label: string;
  readonly domain: "engineering" | "browser" | "design" | "growth" | "commerce" | "media" | "finance";
  readonly state: PlatformCapabilityState;
  readonly adapter: string | null;
  readonly requiresOwnerApproval: boolean;
  readonly requiresFourEyes: boolean;
  readonly externalSideEffect: boolean;
  readonly description: string;
}

export const PLATFORM_CAPABILITY_REGISTRY: readonly PlatformCapabilityDefinition[] = Object.freeze([
  { id: "code.develop", label: "تطوير الكود", domain: "engineering", state: "sandbox_mock", adapter: null, requiresOwnerApproval: true, requiresFourEyes: true, externalSideEffect: false, description: "تحضير تغييرات الكود ومراجعتها دون كتابة أو دمج تلقائي." },
  { id: "code.test", label: "تشغيل الاختبارات", domain: "engineering", state: "sandbox_mock", adapter: null, requiresOwnerApproval: true, requiresFourEyes: false, externalSideEffect: false, description: "اقتراح وتشغيل اختبارات داخل بيئة CI المعتمدة فقط." },
  { id: "browser.read", label: "تكامل المتصفح للقراءة", domain: "browser", state: "contract_only", adapter: null, requiresOwnerApproval: true, requiresFourEyes: false, externalSideEffect: false, description: "عقد تكامل للبحث والتنقل وقراءة الصفحات؛ لا يوجد متصفح موصول هنا." },
  { id: "browser.write", label: "تفاعل المتصفح والكتابة", domain: "browser", state: "locked", adapter: null, requiresOwnerApproval: true, requiresFourEyes: true, externalSideEffect: true, description: "مقفول حتى اعتماد أداة موثوقة وسياسة تنفيذ ومراجعة مستقلة." },
  { id: "brand.design", label: "تصميم الهوية", domain: "design", state: "sandbox_mock", adapter: null, requiresOwnerApproval: true, requiresFourEyes: false, externalSideEffect: false, description: "إعداد موجزات وتصميمات أولية دون نشر أو شراء أصول." },
  { id: "campaigns.manage", label: "إدارة الحملات", domain: "growth", state: "contract_only", adapter: null, requiresOwnerApproval: true, requiresFourEyes: true, externalSideEffect: true, description: "عقد إدارة حملات؛ لا تعديل أو إنفاق إعلاني دون تكامل وموافقة." },
  { id: "partnerships.crm", label: "الشراكات والعملاء", domain: "growth", state: "contract_only", adapter: null, requiresOwnerApproval: true, requiresFourEyes: false, externalSideEffect: false, description: "عقد CRM للشراكات والعملاء؛ لا رسائل خارجية أو التزامات تلقائية." },
  { id: "commerce.catalog", label: "إدارة كتالوج المتجر", domain: "commerce", state: "contract_only", adapter: null, requiresOwnerApproval: true, requiresFourEyes: false, externalSideEffect: false, description: "عقد لإعداد بيانات المنتجات؛ لا شراء أو تحصيل أو تعديل متجر حي." },
  { id: "video.compose", label: "تجهيز الفيديو", domain: "media", state: "sandbox_mock", adapter: null, requiresOwnerApproval: true, requiresFourEyes: false, externalSideEffect: false, description: "سيناريو وHook وتعليق صوتي نصي وSafe Zones كمسودات محلية." },
  { id: "content.schedule", label: "تحضير الجدولة", domain: "media", state: "sandbox_mock", adapter: null, requiresOwnerApproval: true, requiresFourEyes: false, externalSideEffect: false, description: "تحضير جدول ومسودات؛ لا جدولة خارجية فعلية." },
  { id: "content.publish", label: "النشر الخارجي", domain: "media", state: "locked", adapter: null, requiresOwnerApproval: true, requiresFourEyes: true, externalSideEffect: true, description: "مقفول حتى OAuth موثق ومراجعة حقوق وموافقة 4-Eyes." },
  { id: "commerce.purchase", label: "الشراء والدفع", domain: "commerce", state: "locked", adapter: null, requiresOwnerApproval: true, requiresFourEyes: true, externalSideEffect: true, description: "مقفول بالكامل؛ لا شراء أو تحصيل أو تفعيل مدفوع." },
  { id: "finance.payout", label: "السحب والتحويلات المالية", domain: "finance", state: "locked", adapter: null, requiresOwnerApproval: true, requiresFourEyes: true, externalSideEffect: true, description: "مقفول بالكامل؛ لا سحب أو تحويل أو تسوية." }
]);

export interface CapabilityExecutionContext {
  readonly adapterConnected: boolean;
  readonly ownerApproved: boolean;
  readonly independentApprovalCount: number;
}

export type CapabilityDecision =
  | { readonly allowed: true; readonly mode: "connected" }
  | { readonly allowed: false; readonly code: "CAPABILITY_UNKNOWN" | "CAPABILITY_LOCKED" | "CAPABILITY_NOT_CONNECTED" | "ADAPTER_NOT_CONNECTED" | "OWNER_APPROVAL_REQUIRED" | "FOUR_EYES_REQUIRED" };

export function evaluateCapabilityDefinition(capability: PlatformCapabilityDefinition, context: CapabilityExecutionContext): CapabilityDecision {
  if (capability.state === "locked") return { allowed: false, code: "CAPABILITY_LOCKED" };
  if (capability.requiresOwnerApproval && !context.ownerApproved) return { allowed: false, code: "OWNER_APPROVAL_REQUIRED" };
  if (capability.requiresFourEyes && context.independentApprovalCount < 2) return { allowed: false, code: "FOUR_EYES_REQUIRED" };
  if (capability.state !== "connected") return { allowed: false, code: "CAPABILITY_NOT_CONNECTED" };
  if (!capability.adapter || !context.adapterConnected) return { allowed: false, code: "ADAPTER_NOT_CONNECTED" };
  return { allowed: true, mode: "connected" };
}

export function decidePlatformCapability(id: string, context: CapabilityExecutionContext): CapabilityDecision {
  const capability = PLATFORM_CAPABILITY_REGISTRY.find((item) => item.id === id);
  if (!capability) return { allowed: false, code: "CAPABILITY_UNKNOWN" };
  return evaluateCapabilityDefinition(capability, context);
}

export function createCapabilityProposal(id: string): { readonly capabilityId: string; readonly status: "proposal_only"; readonly grantsChanged: false; readonly executionStarted: false } {
  if (!PLATFORM_CAPABILITY_REGISTRY.some((item) => item.id === id)) throw new Error("CAPABILITY_UNKNOWN");
  return Object.freeze({ capabilityId: id, status: "proposal_only", grantsChanged: false, executionStarted: false });
}
