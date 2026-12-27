export type RiskAlertOrigin = "CONNECTED" | "SANDBOX_MOCK" | "MISSING_CREDENTIAL";
export type RiskSeverity = "LOW" | "MEDIUM" | "HIGH";
export type RiskRecommendation = "PAUSE_REVIEW" | "ISOLATE_REVIEW" | "ESCALATE_4_EYES";

export interface StaffRiskAlert {
  readonly id: string;
  readonly origin: RiskAlertOrigin;
  readonly severity: RiskSeverity;
  readonly title: string;
  readonly reason: string;
  readonly subject: string;
  readonly impact: string;
  readonly evidenceSha256: string | null;
  readonly recommendations: readonly RiskRecommendation[];
}

export type WorkspaceTaskStatus = "SIMULATED" | "PENDING" | "APPROVED_SANDBOX";

export interface WorkspaceExecutionTask {
  readonly id: string;
  readonly title: string;
  readonly status: WorkspaceTaskStatus;
  readonly output: string;
  readonly scopeLabel: "TRIPLE_SCOPE_BOUND";
}

export const INITIAL_STAFF_RISK_ALERTS: readonly StaffRiskAlert[] = Object.freeze([
  {
    id: "RADAR-DEMO-001",
    origin: "SANDBOX_MOCK",
    severity: "MEDIUM",
    title: "محاكاة تعارض في سجل الموظفين",
    reason: "سيناريو اختبار محلي للتحقق من كشف تعارض هوية موظف قبل توزيع المهمة.",
    subject: "EMP-017 · QA Engineer",
    impact: "قد يؤدي التعارض إلى إسناد مهمة لممثل غير مطابق؛ لا توجد واقعة تشغيلية مثبتة.",
    evidenceSha256: null,
    recommendations: ["PAUSE_REVIEW", "ESCALATE_4_EYES"]
  },
  {
    id: "RADAR-DEMO-002",
    origin: "SANDBOX_MOCK",
    severity: "LOW",
    title: "محاكاة طلب صلاحية خارج النطاق",
    reason: "اختبار رفض طلب إضافة أداة غير موجودة في سجل القدرات المعتمد.",
    subject: "EMP-023 · Security",
    impact: "يجب رفض التصعيد التلقائي وإحالة المقترح لمراجعة مستقلة.",
    evidenceSha256: null,
    recommendations: ["ISOLATE_REVIEW", "ESCALATE_4_EYES"]
  }
]);

export const INITIAL_WORKSPACE_TASKS: readonly WorkspaceExecutionTask[] = Object.freeze([
  {
    id: "WS-DEMO-01",
    title: "مراجعة مسار Staff & Risk Radar",
    status: "SIMULATED",
    output: "تم تجهيز نموذج التنبيه والتوصيات دون استدعاء أدوات تشغيلية.",
    scopeLabel: "TRIPLE_SCOPE_BOUND"
  },
  {
    id: "WS-DEMO-02",
    title: "مراجعة عزل بيانات التنفيذ",
    status: "PENDING",
    output: "بانتظار مراجعة مستقلة؛ لا توجد كتابة أو قراءة خارج النطاق.",
    scopeLabel: "TRIPLE_SCOPE_BOUND"
  },
  {
    id: "WS-DEMO-03",
    title: "فحص عرض Capability Registry",
    status: "APPROVED_SANDBOX",
    output: "اعتماد عرض تجريبي فقط؛ لم يتم منح أي صلاحية أو ربط مزود.",
    scopeLabel: "TRIPLE_SCOPE_BOUND"
  }
]);

export const CAPABILITY_EXTENSION_PROPOSALS = Object.freeze([
  { id: "CAP-ADAPTER-01", name: "Browser Adapter", status: "PROPOSAL_ONLY", detail: "عقد تكامل متصفح؛ يحتاج موفرًا موثقًا واختبارات عزل." },
  { id: "CAP-DESIGN-01", name: "Design Adapter", status: "PROPOSAL_ONLY", detail: "عقد تصميم وهويات؛ لا توجد أداة خارجية مفعلة." },
  { id: "CAP-PARTNERS-01", name: "Partnerships Adapter", status: "PROPOSAL_ONLY", detail: "عقد إدارة شراكات وحملات؛ التنفيذ الخارجي غير موصول." }
] as const);

export const LOCKED_CAPABILITIES = Object.freeze([
  "الدفع والتحصيل",
  "الشراء",
  "السحب والمحافظ",
  "النشر الخارجي الحي",
  "منح الأسرار وبيانات الاعتماد",
  "الدمج والنشر الإنتاجي"
] as const);

export function isSha256Digest(value: string | null): value is string {
  return typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);
}
