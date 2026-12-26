"use client";

import React, { FormEvent, useMemo, useState } from "react";
import ApprovalCard, { type ApprovalCardData } from "../components/ApprovalCard";
import SecurityPatcherPanel, { type SecurityFinding } from "../components/SecurityPatcherPanel";

type FeatureState = "LIVE" | "SANDBOX_MOCK" | "BETA_STAGING" | "LOCKED";
type AuditEntry = { id: string; time: string; actor: string; action: string; result: string };
type Employee = { id: string; role: string; status: "ACTIVE" | "IDLE" | "PAUSED"; currentTask: string };

const initialEmployees: Employee[] = [
  { id: "EMP-001", role: "Executive Operations Manager", status: "ACTIVE", currentTask: "متابعة خطة التشغيل" },
  { id: "EMP-002", role: "Project Portfolio Manager", status: "ACTIVE", currentTask: "مراجعة المشاريع" },
  { id: "EMP-003", role: "Product Strategy", status: "IDLE", currentTask: "بانتظار مهمة" },
  { id: "EMP-004", role: "Requirements Analyst", status: "IDLE", currentTask: "بانتظار مهمة" },
  { id: "EMP-005", role: "System Architect", status: "ACTIVE", currentTask: "مراجعة المعمارية" },
  { id: "EMP-006", role: "Backend Engineering", status: "ACTIVE", currentTask: "مهام API" },
  { id: "EMP-007", role: "Frontend Engineering", status: "IDLE", currentTask: "بانتظار مهمة" },
  { id: "EMP-008", role: "Mobile & PWA", status: "IDLE", currentTask: "بانتظار مهمة" },
  { id: "EMP-009", role: "Database Engineering", status: "ACTIVE", currentTask: "سلامة البيانات" },
  { id: "EMP-010", role: "AI & Model Orchestration", status: "ACTIVE", currentTask: "تقييم النماذج" },
  { id: "EMP-011", role: "Prompt & Agent Engineering", status: "IDLE", currentTask: "بانتظار مهمة" },
  { id: "EMP-012", role: "Automation Engineering", status: "IDLE", currentTask: "بانتظار مهمة" },
  { id: "EMP-013", role: "Quality Assurance", status: "ACTIVE", currentTask: "اختبارات القبول" },
  { id: "EMP-014", role: "Security Operations", status: "ACTIVE", currentTask: "مراقبة التنبيهات" },
  { id: "EMP-015", role: "Privacy & Compliance", status: "IDLE", currentTask: "بانتظار مهمة" },
  { id: "EMP-016", role: "Data & Analytics", status: "IDLE", currentTask: "بانتظار مهمة" },
  { id: "EMP-017", role: "Research & Intelligence", status: "IDLE", currentTask: "بانتظار مهمة" },
  { id: "EMP-018", role: "Content & Localization", status: "IDLE", currentTask: "بانتظار مهمة" },
  { id: "EMP-019", role: "Finance Operations", status: "PAUSED", currentTask: "موقوف حتى اعتماد المالك" },
  { id: "EMP-020", role: "Integrations Engineering", status: "IDLE", currentTask: "بانتظار مهمة" },
  { id: "EMP-021", role: "Infrastructure & Reliability", status: "ACTIVE", currentTask: "فحص الاعتمادية" },
  { id: "EMP-022", role: "Release & Rollback", status: "IDLE", currentTask: "بانتظار مهمة" },
  { id: "EMP-023-SEC-PATCHER", role: "Security Patcher", status: "ACTIVE", currentTask: "فحص الثغرات والرقع المعزولة" },
];

const initialApprovals: ApprovalCardData[] = [
  {
    id: "APR-STG-0001",
    actionType: "إضافة طبقة تحقق أمني على Staging",
    riskLevel: "HIGH",
    repoUrl: "https://github.com/sotakofficial/OQ-VARENTO",
    branch: "feat/phase-4-owner-admin-security-console",
    commitSha: "0123456789abcdef0123456789abcdef01234567",
    testStatus: "PASSED",
    rollbackPlan: "العودة إلى آخر Commit معتمد دون التراجع التلقائي عن قاعدة البيانات.",
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    projectId: "oq-varento",
    signature: "c2lnbmVkLWFwcHJvdmFsLWRlbW8tY29udGVudC1ub3QtYS1yZWFsLXNpZw==",
  },
];

const featureStates: Array<{ name: string; state: FeatureState; detail: string }> = [
  { name: "Owner Authentication + 2FA", state: "BETA_STAGING", detail: "يتطلب ربط التحقق بالخادم قبل اعتباره LIVE." },
  { name: "Billing Kill-Lock", state: "LOCKED", detail: "مقفول افتراضياً؛ لا fallback مدفوع." },
  { name: "Owner Executive Director UI", state: "SANDBOX_MOCK", detail: "واجهة العرض جاهزة؛ ربط أدوات التنفيذ غير مكتمل." },
  { name: "Signed Approval UI", state: "SANDBOX_MOCK", detail: "العرض لا ينفذ Merge أو Deploy." },
  { name: "EMP-023 Security Patcher UI", state: "SANDBOX_MOCK", detail: "يحتاج محرك فحص وخدمة رقع متصلة." },
  { name: "Immutable Audit Viewer", state: "BETA_STAGING", detail: "عرض توضيحي؛ مصدر السجل append-only يجب أن يكون الخادم." },
  { name: "Emergency Kill Switch", state: "LOCKED", detail: "زر الواجهة لا يدّعي فصل الطوابير دون تأكيد الخادم." },
];

function StateBadge({ state }: { state: FeatureState }) {
  return <span className={`state-pill state-pill--${state.toLowerCase()}`}>{state}</span>;
}

async function postOwnerAction(path: string, body: unknown): Promise<unknown> {
  const response = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json", "x-requested-with": "OQ-VARENTO-Owner-Console" },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({})) as { message?: string; error?: string };
  if (!response.ok) {
    throw new Error(payload.message || payload.error || `تعذر تنفيذ الطلب (HTTP ${response.status}).`);
  }
  return payload;
}

export default function OwnerAdminPage() {
  const [employees, setEmployees] = useState(initialEmployees);
  const [approvals, setApprovals] = useState(initialApprovals);
  const [messages, setMessages] = useState([
    { from: "director", text: "مرحباً. أنا المدير التنفيذي للمالك. أستطيع مناقشة الأهداف وتحويل الطلبات الواضحة إلى خطة، لكن لا يمكنني تجاوز موافقات المالك أو فك القفل المالي." },
  ]);
  const [draft, setDraft] = useState("");
  const [audit, setAudit] = useState<AuditEntry[]>([
    { id: "AUD-0003", time: new Date().toISOString(), actor: "SYSTEM", action: "Billing Kill-Lock initialized", result: "LOCKED · paid fallback denied" },
    { id: "AUD-0002", time: new Date(Date.now() - 60000).toISOString(), actor: "SYSTEM", action: "Owner console session policy", result: "oq-owner-auth + MFA required" },
    { id: "AUD-0001", time: new Date(Date.now() - 120000).toISOString(), actor: "SYSTEM", action: "Security boundary loaded", result: "EMP-023 least privilege" },
  ]);
  const [killSwitchBusy, setKillSwitchBusy] = useState(false);
  const [killSwitchMessage, setKillSwitchMessage] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState("راجع ثغرات الأمان في المشروع وجهّز خطة رقع على Staging فقط.");
  const [dispatchLog, setDispatchLog] = useState<Array<{ time: string; task: string; assignees: string[]; state: string }>>([]);
  const [auditFilter, setAuditFilter] = useState("");

  const activeCount = useMemo(() => employees.filter((item) => item.status === "ACTIVE").length, [employees]);
  const filteredAudit = audit.filter((item) => [item.id, item.actor, item.action, item.result].join(" ").toLowerCase().includes(auditFilter.toLowerCase()));

  function previewDispatch() {
    const assignees = selectedTask.includes("ثغرات")
      ? ["EMP-014", "EMP-023-SEC-PATCHER", "EMP-013"]
      : selectedTask.includes("اختبارات")
        ? ["EMP-004", "EMP-013", "EMP-005"]
        : ["EMP-021", "EMP-022", "EMP-005"];
    setDispatchLog((current) => [{ time: new Date().toISOString(), task: selectedTask, assignees, state: "SANDBOX_MOCK · OWNER APPROVAL REQUIRED" }, ...current]);
    appendAudit("OWNER EXECUTIVE DIRECTOR (PREVIEW)", "Proposed employee task distribution", assignees.join(", "));
  }

  function appendAudit(actor: string, action: string, result: string) {
    setAudit((current) => [{
      id: `AUD-${String(current.length + 1).padStart(4, "0")}`,
      time: new Date().toISOString(),
      actor,
      action,
      result,
    }, ...current]);
  }

  async function sendDirectorMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || chatBusy) return;
    setMessages((current) => [...current, { from: "owner", text: content }]);
    setDraft("");
    setChatBusy(true);
    try {
      let activeConversationId = conversationId;
      if (!activeConversationId) {
        const created = await postOwnerAction("/api/v1/conversations", {
          directorKind: "owner",
          title: "Owner Executive Director",
        }) as { id?: string };
        if (typeof created.id !== "string" || !created.id) {
          throw new Error("استجابة إنشاء محادثة المالك لا تحتوي على معرف صالح.");
        }
        activeConversationId = created.id;
        setConversationId(activeConversationId);
      }
      const accepted = await postOwnerAction(
        `/api/v1/conversations/${encodeURIComponent(activeConversationId)}/messages`,
        { content, mode: "conversation", locale: "ar-EG" },
      ) as { status?: string; taskId?: string | null };
      setMessages((current) => [...current, {
        from: "director",
        text: accepted.status === "accepted" || accepted.status === "completed"
          ? "وصلت رسالتك إلى محادثة المدير التنفيذي. تم إرسالها بوضع المناقشة فقط؛ لم يتم إنشاء مهمة أو توزيع عمل أو تغيير صلاحيات."
          : "تم استلام رد من الخدمة، لكن حالته غير معروفة. لم أعتبر أي مهمة منفذة.",
      }]);
    } catch (error) {
      setMessages((current) => [...current, {
        from: "director",
        text: error instanceof Error ? error.message : "خدمة المدير التنفيذي غير متاحة حالياً. لم يتم توزيع مهام.",
      }]);
    } finally {
      setChatBusy(false);
    }
  }

  async function triggerEmergencyStop() {
    if (killSwitchBusy) return;
    const confirmed = window.confirm("تأكيد طلب الإيقاف الطارئ؟ سيطلب النظام من الخادم إيقاف الطوابير والموظفين. لن نعرض نجاحاً إلا بعد تأكيد الخادم.");
    if (!confirmed) return;
    setKillSwitchBusy(true);
    setKillSwitchMessage("");
    try {
      await postOwnerAction("/api/v1/owner/emergency-stop", {
        scope: "tenant",
        reason: "Owner requested emergency stop from the executive console",
      });
      setEmployees((current) => current.map((employee) => ({ ...employee, status: "PAUSED" })));
      appendAudit("OWNER", "Emergency kill switch", "SERVER_CONFIRMED · queues and employees paused");
      setKillSwitchMessage("أكد الخادم تنفيذ الإيقاف الطارئ.");
    } catch (error) {
      appendAudit("OWNER", "Emergency kill switch request", "NOT_CONFIRMED · no local state changed");
      setKillSwitchMessage(error instanceof Error ? error.message : "لم يؤكد الخادم الإيقاف. لم يتم تغيير حالة الموظفين محلياً.");
    } finally {
      setKillSwitchBusy(false);
    }
  }

  async function handleApproval(action: "approve" | "reject" | "modify", approval: ApprovalCardData) {
    if (action === "approve" && (Date.parse(approval.expiresAt) <= Date.now() || approval.testStatus !== "PASSED")) {
      throw new Error("الاعتماد محظور: الموافقة منتهية أو الاختبارات لم تنجح.");
    }
    const endpoint = action === "approve" ? "approve" : action === "reject" ? "reject" : "modify";
    await postOwnerAction(`/api/v1/owner/approvals/${encodeURIComponent(approval.id)}/${endpoint}`, {
      projectId: approval.projectId,
      repoUrl: approval.repoUrl,
      branch: approval.branch,
      commitSha: approval.commitSha,
      signature: approval.signature,
    });
    appendAudit("OWNER", `Approval ${action}`, approval.id);
    if (action !== "modify") setApprovals((current) => current.filter((item) => item.id !== approval.id));
  }

  async function runSecurityScan(): Promise<SecurityFinding[]> {
    const result = await postOwnerAction("/api/v1/security/scans", {
      employeeId: "EMP-023-SEC-PATCHER",
      scope: "staging",
      findings: ["SSRF", "Prompt Injection", "Memory Leak", "RBAC", "Secret Exposure"],
    }) as { findings?: SecurityFinding[] };
    if (!Array.isArray(result.findings)) throw new Error("استجابة محرك الفحص غير صالحة؛ لم يتم تحديث الحالات.");
    appendAudit("EMP-023-SEC-PATCHER", "Security scan", "Server returned verifiable finding set");
    return result.findings;
  }

  async function prepareSecurityPatch(findingIds: string[]) {
    await postOwnerAction("/api/v1/security/patches", {
      employeeId: "EMP-023-SEC-PATCHER",
      findingIds,
      target: "isolated-branch",
      requireOwnerApproval: true,
    });
    appendAudit("EMP-023-SEC-PATCHER", "Prepare isolated security patch", findingIds.join(", "));
  }

  return (
    <main className="owner-shell" dir="rtl">
      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-mark">OQ</div>
          <div><strong>OQ VARENTO</strong><small>لوحة المالك التنفيذية</small></div>
        </div>
        <div className="topbar-status">
          <span className="lock-indicator"><i /> BILLING LOCKED</span>
          <span className="twofa-indicator">2FA · REQUIRED</span>
          <button className="button button--danger emergency-button" onClick={() => void triggerEmergencyStop()} disabled={killSwitchBusy}>
            {killSwitchBusy ? "جارٍ طلب الإيقاف…" : "⏻ Kill Switch طوارئ"}
          </button>
        </div>
      </header>

      <section className="welcome-row">
        <div>
          <div className="eyebrow">OWNER CONTROL PLANE · PHASE 4</div>
          <h1>مركز القيادة التنفيذي</h1>
          <p>إدارة المشاريع والموظفين والموافقات والأمن من مساحة مالك واحدة.</p>
        </div>
        <div className="security-summary">
          <div><span>Issuer</span><strong dir="ltr">oq-owner-auth</strong></div>
          <div><span>Audience</span><strong dir="ltr">oq-owner-admin</strong></div>
          <div><span>الموظفون النشطون</span><strong>{activeCount} / 23</strong></div>
        </div>
      </section>

      <section className="critical-banner">
        <span className="critical-icon">!</span>
        <div><strong>الحماية المالية مفعّلة افتراضياً</strong><p>Billing Kill-Lock = TRUE · Paid fallback = DENY · لا يتم فتح الدفع أو استخدام مزوّد مدفوع بصمت.</p></div>
        <StateBadge state="LOCKED" />
      </section>

      {killSwitchMessage && <div className="notice" role="status">{killSwitchMessage}</div>}

      <section className="feature-grid" aria-label="حالة الميزات">
        {featureStates.map((feature) => (
          <article className="feature-card" key={feature.name}>
            <div className="feature-card__top"><strong>{feature.name}</strong><StateBadge state={feature.state} /></div>
            <p>{feature.detail}</p>
          </article>
        ))}
      </section>

      <div className="dashboard-grid">
        <section className="panel director-panel">
          <div className="panel-heading">
            <div><div className="eyebrow">OWNER EXECUTIVE DIRECTOR</div><h2>المدير التنفيذي للمالك</h2><p>مناقشة · تخطيط · توزيع مهام بموافقة المالك</p></div>
            <span className="state-pill state-pill--sandbox">SANDBOX_MOCK</span>
          </div>
          <div className="director-rules">
            <span>✓ لا ينشئ مهمة من نقاش عادي</span>
            <span>✓ لا يتجاوز موافقات المالك</span>
            <span>✓ لا يفتح Billing أو Production</span>
          </div>
          <div className="chat-window" aria-live="polite">
            {messages.map((message, index) => (
              <div className={`chat-message chat-message--${message.from}`} key={index}>
                <span>{message.from === "director" ? "المدير التنفيذي" : "المالك"}</span>
                <p>{message.text}</p>
              </div>
            ))}
          </div>
          <form className="director-compose" onSubmit={(event) => void sendDirectorMessage(event)}>
            <textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={16000}
              placeholder="اكتب هدفك أو ناقش فكرة مع المدير التنفيذي…" aria-label="رسالة للمدير التنفيذي" />
            <button className="button button--gold" type="submit" disabled={chatBusy || !draft.trim()}>
              {chatBusy ? "جارٍ الاتصال…" : "إرسال"}
            </button>
          </form>
          <div className="task-dispatch">
            <div><strong>سجل توزيع المهام</strong><small>توزيع توضيحي؛ لا توجد مهام فعلية إلا بعد تأكيد API.</small></div>
            <select value={selectedTask} onChange={(event) => setSelectedTask(event.target.value)} aria-label="مثال مهمة">
              <option>راجع ثغرات الأمان في المشروع وجهّز خطة رقع على Staging فقط.</option>
              <option>راجع اختبارات القبول وتعارضات المعمارية.</option>
              <option>حلل مخاطر الاعتمادية وخطة التراجع.</option>
            </select>
            <button className="button button--quiet" type="button" onClick={previewDispatch}>محاكاة توزيع المهمة على الموظفين</button>
            <div className="dispatch-log">
              {dispatchLog.length === 0 ? <p className="muted">لا توجد عمليات توزيع مسجلة في هذه الجلسة.</p> : dispatchLog.map((entry, index) => (
                <div className="dispatch-entry" key={index}>
                  <p>{entry.task}</p>
                  <div className="dispatch-row">{entry.assignees.map((id) => <span key={id}>{id}</span>)}</div>
                  <small>{new Date(entry.time).toLocaleTimeString("ar-EG")} · {entry.state}</small>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="panel workforce-panel">
          <div className="panel-heading"><div><div className="eyebrow">SPECIALIST WORKFORCE</div><h2>فريق الموظفين · 23</h2><p>الحالة المعروضة محلية إلى أن يتصل سجل الموظفين الفعلي.</p></div><span className="state-pill state-pill--sandbox">SANDBOX_MOCK</span></div>
          <div className="employee-list">
            {employees.map((employee) => (
              <div className="employee-row" key={employee.id}>
                <span className={`employee-dot employee-dot--${employee.status.toLowerCase()}`} />
                <div><strong>{employee.id}</strong><small>{employee.role}</small></div>
                <span className={`employee-status employee-status--${employee.status.toLowerCase()}`}>{employee.status}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-heading"><div><div className="eyebrow">OWNER SIGNED GATE</div><h2>الموافقات الموقّعة</h2><p>كل موافقة مرتبطة بالمشروع والمستودع والفرع والـCommit ومدة صلاحية محددة.</p></div><span className="state-pill state-pill--sandbox">SANDBOX_MOCK</span></div>
        <div className="approval-list">
          {approvals.length ? approvals.map((approval) => (
            <ApprovalCard key={approval.id} approval={approval}
              onApprove={(item) => handleApproval("approve", item)}
              onReject={(item) => handleApproval("reject", item)}
              onModify={(item) => handleApproval("modify", item)} />
          )) : <p className="empty-state">لا توجد موافقات معلقة في بيانات العرض.</p>}
        </div>
      </section>

      <SecurityPatcherPanel onRunScan={runSecurityScan} onPreparePatch={prepareSecurityPatch} />

      <section className="panel audit-panel">
        <div className="panel-heading"><div><div className="eyebrow">APPEND-ONLY EVIDENCE</div><h2>سجل التدقيق</h2><p>واجهة القراءة فقط. عدم قابلية التعديل يجب فرضها في قاعدة البيانات والخادم، لا في React وحده.</p></div><span className="state-pill state-pill--beta">BETA_STAGING</span></div>
        <div className="audit-toolbar">
          <input value={auditFilter} onChange={(event) => setAuditFilter(event.target.value)} placeholder="ابحث في السجل…" aria-label="البحث في سجل التدقيق" />
          <span>{filteredAudit.length} أحداث ظاهرة</span>
        </div>
        <div className="table-scroll">
          <table className="audit-table">
            <thead><tr><th>المعرف</th><th>الوقت</th><th>الفاعل</th><th>الإجراء</th><th>النتيجة</th></tr></thead>
            <tbody>{filteredAudit.map((entry) => (
              <tr key={entry.id}><td className="mono">{entry.id}</td><td dir="ltr">{new Date(entry.time).toLocaleString("ar-EG")}</td><td>{entry.actor}</td><td>{entry.action}</td><td>{entry.result}</td></tr>
            ))}</tbody>
          </table>
        </div>
        <p className="approval-footnote">الأحداث التي أضيفت في هذه الجلسة محلية للعرض وليست بديلاً عن سجل D1 append-only أو توقيع/تجزئة متسلسلة محفوظة على الخادم.</p>
      </section>

      <footer className="page-footer">
        <span>OQ VARENTO · OWNER CONTROL</span>
        <span>Fail closed · Owner approval required · Production protected</span>
      </footer>
    </main>
  );
}
