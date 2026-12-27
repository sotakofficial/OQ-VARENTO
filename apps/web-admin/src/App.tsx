import React, { useEffect, useMemo, useState } from "react";
import { EMPLOYEE_REGISTRY } from "../../../packages/agents/src/registry-23";
import { PROTECTION_TEAM_MATRIX } from "../../../packages/security/src/protection-teams";
import { PLATFORM_CAPABILITY_REGISTRY, createCapabilityProposal } from "../../../packages/agents/src/platform-capability-registry";
import { createEmployeeExpansionProposal, routeOwnerCommand, type OwnerCommandRouteProposal } from "../../../packages/agents/src/owner-command-router";
import { checkRegistryIntegrity, toSafeRiskEvent, toSafeWorkspaceRun, toSafeWorkspaceAssignment, type RawAuditEvent, type RawWorkspaceRun, type RawWorkspaceAssignment } from "../../../packages/owner-assistant/src/control-plane-view-model";

type Tab = "director" | "overview" | "staff" | "workspace" | "controls";
type ControlTab = "capabilities" | "approvals" | "security";
type Approval = { id: string; action_type: string; resource_type: string; resource_id: string | null; status: string; created_at: string; decided_at: string | null };
type Overview = { sourceState: "connected"; generatedAt: string; approvals: Approval[]; events: RawAuditEvent[]; runs: RawWorkspaceRun[]; assignments: RawWorkspaceAssignment[]; evidenceSha256State: "not_attached"; sideEffects: false };
type SecurityScan = { status: string; generatedAt: string; findings: Array<{ code: string; severity: string; count?: number; active?: number }> };
type KillState = { active: boolean; reason?: string; activatedAt?: string | null; updatedAt?: string };

async function api<T>(path: string, token: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    credentials: "include",
    cache: "no-store",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const raw = await response.text();
  let data: unknown = null;
  try { data = raw ? JSON.parse(raw) as unknown : null; } catch { data = { error: "non_json_response" }; }
  if (!response.ok) throw new Error("API " + response.status + ": " + String((data as { error?: string } | null)?.error || "request_failed"));
  return data as T;
}

export default function App() {
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("director");
  const [staffDrawerOpen, setStaffDrawerOpen] = useState(false);
  const [controlTab, setControlTab] = useState<ControlTab>("capabilities");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [securityScan, setSecurityScan] = useState<SecurityScan | null>(null);
  const [killState, setKillState] = useState<KillState | null>(null);
  const [twoFactor, setTwoFactor] = useState("");
  const [stepUpStatus, setStepUpStatus] = useState("");
  const [notice, setNotice] = useState("");
  const [directorCommand, setDirectorCommand] = useState("");
  const [directorProposal, setDirectorProposal] = useState<OwnerCommandRouteProposal | null>(null);
  const [expansionProjectId, setExpansionProjectId] = useState("");
  const [expansionSpecialty, setExpansionSpecialty] = useState("");
  const [expansionObjective, setExpansionObjective] = useState("");
  const [expansionProposal, setExpansionProposal] = useState("");

  const events = useMemo(() => (overview?.events || []).map(toSafeRiskEvent).filter((item): item is NonNullable<typeof item> => item !== null), [overview]);
  const runs = useMemo(() => (overview?.runs || []).map(toSafeWorkspaceRun).filter((item): item is NonNullable<typeof item> => item !== null), [overview]);
  const assignments = useMemo(() => (overview?.assignments || []).map(toSafeWorkspaceAssignment).filter((item): item is NonNullable<typeof item> => item !== null), [overview]);
  const critical = events.filter((item) => item.severity === "critical").length;
  const high = events.filter((item) => item.severity === "high").length;
  const pending = approvals.filter((item) => item.status === "pending").length;
  const registryIntegrity = checkRegistryIntegrity(EMPLOYEE_REGISTRY.map((employee) => employee.code), PROTECTION_TEAM_MATRIX.map((team) => team.actorId));

  async function load(tokenValue: string) {
    setBusy(true);
    try {
      const result = await api<Overview>("/api/v1/owner/control-plane/overview", tokenValue);
      if (result.sourceState !== "connected" || result.sideEffects !== false) throw new Error("CONTROL_PLANE_RESPONSE_NOT_VERIFIED");
      setOverview(result);
      const [approvalResult, scanResult, killResult] = await Promise.allSettled([
        api<{ approvals: Approval[] }>("/api/v1/owner/approvals", tokenValue),
        api<SecurityScan>("/api/v1/owner/security/scan", tokenValue),
        api<KillState>("/api/v1/owner/kill-switch", tokenValue)
      ]);
      if (approvalResult.status === "fulfilled") setApprovals(approvalResult.value.approvals || []);
      if (scanResult.status === "fulfilled") setSecurityScan(scanResult.value);
      if (killResult.status === "fulfilled") setKillState(killResult.value);
      setNotice("");
    } catch (error) {
      setOverview(null);
      setLoginError(error instanceof Error ? error.message : "تعذر تحميل لوحة المالك.");
    } finally { setBusy(false); }
  }

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setLoginError("");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST", credentials: "include", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password })
      });
      const data = await response.json() as { accessToken?: string; issuer?: string; audience?: string; error?: string };
      if (!response.ok || !data.accessToken || data.issuer !== "oq-owner-auth" || data.audience !== "oq-owner-apps") {
        throw new Error(data.error || "OWNER_LOGIN_REJECTED");
      }
      setPassword("");
      setToken(data.accessToken);
      await load(data.accessToken);
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "تعذر تسجيل الدخول.");
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!token) return;
    const timer = window.setInterval(() => { void load(token); }, 30000);
    return () => window.clearInterval(timer);
  }, [token]);

  async function verifyStepUp() {
    if (!token) return;
    setStepUpStatus("");
    try {
      const result = await api<{ stepUpVerifiedUntil: string }>("/api/v1/owner/auth/step-up", token, "POST", { type: "totp", code: twoFactor });
      if (!result.stepUpVerifiedUntil || Date.parse(result.stepUpVerifiedUntil) <= Date.now()) throw new Error("STEP_UP_RESPONSE_INVALID");
      setStepUpStatus("تم التحقق من الخادم حتى " + result.stepUpVerifiedUntil);
      setTwoFactor("");
    } catch (error) {
      setStepUpStatus(error instanceof Error ? error.message : "رفض الخادم التحقق.");
    }
  }

  function proposeEmployeeExpansion(event: React.FormEvent) {
    event.preventDefault();
    try {
      const proposal = createEmployeeExpansionProposal({ projectId: expansionProjectId, specialty: expansionSpecialty, objective: expansionObjective });
      setExpansionProposal("Proposal only · project " + proposal.projectId + " · specialty " + proposal.specialty + " · tenant bound by authenticated server session · employee_agent_id generated by server only after owner approval and 4-Eyes. No registry mutation or execution.");
    } catch {
      setExpansionProposal("أدخل Project ID والتخصص والهدف بشكل صحيح.");
    }
  }

  function proposeDirectorRoute(event: React.FormEvent) {
    event.preventDefault();
    try {
      setDirectorProposal(routeOwnerCommand(directorCommand));
      setDirectorCommand("");
    } catch {
      setNotice("اكتب طلبًا واضحًا أولًا.");
    }
  }

  function suggestCapability(id: string) {
    try {
      const result = createCapabilityProposal(id);
      setNotice("مقترح " + result.capabilityId + " فقط؛ لم تُمنح صلاحية ولم يبدأ تنفيذ.");
    } catch { setNotice("القدرة غير موجودة في السجل."); }
  }

  const nav: { id: Tab; label: string; icon: string }[] = [
    { id: "director", label: "المدير", icon: "✦" },
    { id: "overview", label: "الرئيسية", icon: "⌂" },
    { id: "workspace", label: "التنفيذ", icon: "▤" },
    { id: "controls", label: "الضوابط", icon: "◇" }
  ];

  return <main className="admin-shell">
    <header className="admin-header">
      <div><div className="brand">OQ VARENTO</div><div className="muted">لوحة قيادة المالك · Web</div></div>
      <div className="header-status"><span className={overview ? "state connected" : "state"}>{overview ? "connected" : "missing_credential"}</span>{token && <><button className="quiet" onClick={() => setStaffDrawerOpen(true)}>الفريق</button><button className="quiet" onClick={() => void load(token)}>{busy ? "تحديث…" : "تحديث"}</button></>}</div>
    </header>

    {!token || !overview ? <section className="login-wrap">
      <form className="login-card" onSubmit={login}>
        <h1>دخول المالك</h1>
        <p className="muted">تسجيل الدخول يستخدم خادم المصادقة. رمز JWT يبقى في ذاكرة الصفحة فقط ولا يُحفظ في LocalStorage.</p>
        <label>البريد الإلكتروني<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>كلمة المرور<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
        <button className="primary" disabled={busy}>{busy ? "جارٍ التحقق…" : "تسجيل الدخول"}</button>
        {loginError && <p className="error" role="alert">{loginError}</p>}
        <p className="muted small">إذا كانت مفاتيح ES256/JWKS أو سياسة Staging غير جاهزة، سيُرفض الدخول Fail-Closed.</p>
      </form>
    </section> : <>
      <nav className="main-nav">{nav.map((item) => <button key={item.id} className={tab === item.id ? "active" : ""} onClick={() => setTab(item.id)}><span>{item.icon}</span>{item.label}</button>)}</nav>
      <section className="page-content">
        {tab === "director" && <>
          <div className="page-title"><div><h1>المدير التنفيذي</h1><p className="muted">مناقشة وتوجيه ديناميكي للموظفين والفرق — مقترحات فقط، دون تشغيل تلقائي.</p></div><span className="source">proposal_only</span></div>
          <section className="surface director-surface">
            <div className="director-message"><strong>المدير التنفيذي</strong><p className="muted">اكتب هدفك. سأقترح الموظفين والقدرات وفرق الحماية المناسبة من السجلات المعتمدة. ربط النطاق الثلاثي وموافقة المالك و4-Eyes مطلوبة قبل أي تنفيذ.</p></div>
            <div className="risk-summary"><span className="muted">{critical + high > 0 ? "يوجد " + (critical + high) + " حدث عالي/حرج في أحدث سجل تدقيق." : "لا توجد أحداث عالية/حرجة في أحدث نافذة تدقيق."}</span><button className="quiet" onClick={() => setTab("overview")}>عرض الرادار</button></div>
            <form className="director-composer" onSubmit={proposeDirectorRoute}>
              <input value={directorCommand} onChange={(event) => setDirectorCommand(event.target.value)} placeholder="اكتب توجيهًا أو فكرة تطوير..." aria-label="توجيه المدير" />
              <button className="primary" disabled={!directorCommand.trim()}>اقتراح التوجيه</button>
            </form>
            {directorProposal && <div className="proposal-card">
              <div className="list-row"><strong>نوع المهمة: {directorProposal.intent}</strong><span className="state">proposal_only</span></div>
              <p className="muted">القدرات: {directorProposal.capabilities.join(" · ")}</p>
              <p className="muted">الموظفون المقترحون:</p>
              {directorProposal.employeeAssignments.map((employee) => <div className="list-row" key={employee.employeeAgentId}><strong>{employee.employeeAgentId} · {employee.employeeName}</strong><span className="state">{employee.employeeStatus}</span></div>)}
              {directorProposal.independentProtectionActors.length > 0 && <p className="muted">فرق الحماية المستقلة: {directorProposal.independentProtectionActors.join(" · ")}</p>}
              <p className="warning">موافقة المالك مطلوبة · 4-Eyes: {directorProposal.requiresFourEyes ? "مطلوبة" : "حسب السياسة"} · ربط tenant_id + project_id + employee_agent_id مطلوب من الخادم.</p>
              <p className="muted">لم يبدأ تنفيذ ولم تتغير أي صلاحية.</p>
            </div>}
          </section>
        </>}

        {tab === "overview" && <>
          <div className="page-title"><div><h1>مركز القيادة</h1><p className="muted">ملخص مقروء من الخادم، دون تنفيذ أو تعديل.</p></div><span className="source">D1 · {overview.generatedAt}</span></div>
          <div className="metric-grid">
            <Metric value={EMPLOYEE_REGISTRY.length} label="الموظفون" />
            <Metric value={PROTECTION_TEAM_MATRIX.length} label="فرق الحماية" />
            <Metric value={pending} label="موافقات معلقة" />
            <Metric value={critical + high} label="تنبيهات عالية/حرجة" />
          </div>
          <div className="two-col">
            <section className="surface"><h2>رادار الخطر</h2><div className="risk-counts"><span>حرج: {critical}</span><span>مرتفع: {high}</span></div>
              {events.slice(0, 8).map((item) => <div className="event-row" key={item.id}><strong>{item.eventType}</strong><span className={"severity " + item.severity}>{item.severity}</span><p className="muted">{item.resourceType} · {item.resourceId || "—"} · {item.createdAt}</p>{item.employeeAgentId && <p className="muted">الموظف: {item.employeeName || item.employeeAgentId} · المشروع: {item.projectName || item.projectId}</p>}<p className="muted">{item.impact}</p></div>)}
              {events.length === 0 && <p className="muted">لا توجد أحداث تدقيق في النافذة المعادة.</p>}
            </section>
            <section className="surface"><h2>فرق الحماية الخمسة</h2>{PROTECTION_TEAM_MATRIX.map((team) => <div className="list-row" key={team.teamId}><strong>{team.name}</strong><span className="muted">{team.actorId}</span></div>)}</section>
          </div>
        </>}

        {tab === "workspace" && <>
          <div className="page-title"><div><h1>مساحة تنفيذ المشروع</h1><p className="muted">مهام حقيقية من السجلات المقيّدة بالنطاق الثلاثي فقط.</p></div><span className="source">scope verified</span></div>
          <details className="thinking"><summary>خطوات التحقق ومصدر البيانات</summary><p className="muted">الخادم يربط tenant_id + project_id + employee_agent_id قبل إرجاع أي تشغيل. لا يتم إرجاع output_json أو stack traces أو نصوص الأخطاء.</p></details>
          {runs.length === 0 && assignments.length === 0 ? <section className="surface"><p className="muted">لا توجد عمليات أو تكليفات تنفيذ موثقة في النطاق الحالي.</p></section> : <section className="surface">
            <h2>التكليفات</h2>{assignments.map((assignment) => <div className="run-row" key={"assignment-" + assignment.id}><div><strong>{assignment.employeeName} · {assignment.projectName}</strong><p className="muted">{assignment.employeeAgentId} · {assignment.projectId} · {assignment.id}</p><p className="muted">{assignment.updatedAt || "وقت التحديث غير متاح"}</p></div><span className="state">{assignment.status}</span></div>)}
            <h2>عمليات التنفيذ</h2>{runs.map((run) => <div className="run-row" key={"run-" + run.id}><div><strong>{run.employeeName} · {run.projectName}</strong><p className="muted">{run.employeeAgentId} · {run.projectId}</p><p className="muted">{run.startedAt || "وقت البدء غير متاح"}</p></div><span className="state">{run.status}</span></div>)}
          </section>}
        </>}

        {tab === "controls" && <>
          <div className="page-title"><div><h1>الضوابط الحساسة</h1><p className="muted">الموافقات وStep-up وKill Switch منفصلة عن شاشة المحادثة.</p></div></div>
          <div className="sub-nav">{([{ id: "capabilities", label: "القدرات والأدوات" }, { id: "approvals", label: "الموافقات" }, { id: "security", label: "الأمن وKill Switch" }] as const).map((item) => <button key={item.id} className={controlTab === item.id ? "active" : ""} onClick={() => setControlTab(item.id)}>{item.label}</button>)}</div>
          {controlTab === "capabilities" && <section className="surface"><h2>سجل القدرات القابل للتوسع</h2>{PLATFORM_CAPABILITY_REGISTRY.map((item) => <div className="capability-row" key={item.id}><div><strong>{item.label}</strong><p className="muted">{item.id} · {item.state} · {item.description}</p><p className="muted">Owner approval: {item.requiresOwnerApproval ? "yes" : "no"} · 4-Eyes: {item.requiresFourEyes ? "yes" : "policy-bound"}</p></div><button className="quiet" onClick={() => suggestCapability(item.id)}>اقتراح مراجعة</button></div>)}{notice && <p className="notice">{notice}</p>}</section>}
          {controlTab === "approvals" && <section className="surface"><h2>الموافقات</h2><p className="muted">عرض فقط في هذه الدفعة. لا نعرض أزرار اعتماد قبل ربط بيانات التوقيع ومسار 4-Eyes الكامل.</p>{approvals.map((item) => <div className="list-row" key={item.id}><div><strong>{item.action_type} · {item.resource_type}</strong><p className="muted">{item.id} · {item.created_at}</p></div><span className="state">{item.status}</span></div>)}{approvals.length === 0 && <p className="muted">لا توجد موافقات.</p>}</section>}
          {controlTab === "security" && <>
            <section className="surface step-up-panel">
              <h2>تحقق Step-up / 2FA</h2>
              <p className="muted">يتم التحقق بواسطة الخادم. نجاح Step-up لا يمنح موافقة 4-Eyes ولا يفتح إجراءً حساسًا بمفرده.</p>
              <div className="step-up-row"><input type="password" inputMode="numeric" maxLength={8} autoComplete="one-time-code" value={twoFactor} onChange={(event) => setTwoFactor(event.target.value)} placeholder="رمز TOTP" /><button className="quiet" onClick={() => void verifyStepUp()} disabled={twoFactor.length < 6}>تحقق</button></div>
              {stepUpStatus && <p className="muted">{stepUpStatus}</p>}
            </section>
            <div className="two-col">
            <section className="surface"><h2>حالة Kill Switch</h2>{killState ? <><p className={killState.active ? "warning" : "muted"}>{killState.active ? "مفعّل حسب الخادم" : "غير مفعّل حسب الخادم"}</p><p className="muted">{killState.reason || "لا يوجد سبب مسجل"}</p></> : <p className="warning">حالة Kill Switch غير متاحة من الخادم.</p>}<p className="muted">التفعيل والتحرير غير متاحين من هذه الشاشة؛ مسار 4-Eyes المستقل غير مثبت في هذه الدفعة.</p></section>
            <section className="surface"><h2>فحص الأمن</h2>{securityScan?.findings?.map((item) => <div className="list-row" key={item.code}><strong>{item.code}</strong><span className="severity">{item.severity}</span></div>)}{!securityScan && <p className="muted">لا توجد نتيجة فحص متاحة.</p>}</section>
            </div>
          </>}
        </>}
      </section>
      {staffDrawerOpen && <div className="staff-drawer-backdrop" role="presentation" onClick={() => setStaffDrawerOpen(false)}>
        <aside className="staff-drawer" role="dialog" aria-modal="true" aria-label="الموظفون وفرق الحماية" onClick={(event) => event.stopPropagation()}>
          <div className="staff-drawer-head"><div><h2>الموظفون وفرق الحماية</h2><p className="muted">مساحة المالك فقط · registry-23.ts · EMP-023 مستقل</p></div><button className="quiet" onClick={() => setStaffDrawerOpen(false)}>إغلاق</button></div>
                  <>
                    <div className="page-title"><div><h1>الموظفون وفرق الحماية</h1><p className="muted">السجل الأصلي هو registry-23.ts؛ EMP-023 مستقل عن فرق الحماية.</p></div><span className="source">{EMPLOYEE_REGISTRY.length} employees</span></div>
                    <details className="thinking"><summary>اقتراح بناء أو توسيع موظف</summary>
                      <form className="employee-proposal-form" onSubmit={proposeEmployeeExpansion}>
                        <input value={expansionProjectId} onChange={(event) => setExpansionProjectId(event.target.value)} placeholder="Project ID" required />
                        <input value={expansionSpecialty} onChange={(event) => setExpansionSpecialty(event.target.value)} placeholder="التخصص المطلوب" required />
                        <textarea value={expansionObjective} onChange={(event) => setExpansionObjective(event.target.value)} placeholder="الهدف ونطاق المهمة" required />
                        <button className="quiet">تجهيز مقترح فقط</button>
                      </form>
                      {expansionProposal && <p className="muted">{expansionProposal}</p>}
                    </details>
                    <section className="surface"><strong>فحص اتساق السجلات محليًا: </strong><span className={registryIntegrity.state === "healthy" ? "integrity-ok" : "warning"}>{registryIntegrity.state === "healthy" ? "سليم" : "تعارض"}</span>{registryIntegrity.issues.map((issue) => <p className="warning" key={issue}>{issue}</p>)}</section>
                    <div className="employee-grid">{EMPLOYEE_REGISTRY.map((employee) => <article className="employee" key={employee.code}>
                      <div className="list-row"><strong>{employee.code} · {employee.name}</strong><span className="state">{employee.status}</span></div>
                      <p className="muted">{employee.specialty}</p><p className="muted">الأدوات: {employee.allowedTools.length ? employee.allowedTools.join("، ") : "Deny by default"}</p>
                      <p className="muted">الحصة: {employee.defaultQuota.tasksPerDay}/يوم · توازي {employee.defaultQuota.maxParallel} · موافقة المالك {employee.requiresOwnerApproval ? "مطلوبة" : "غير مطلوبة"}</p>
                    </article>)}</div>
                    <section className="surface"><h2>فرق الحماية المستقلة</h2><div className="employee-grid">{PROTECTION_TEAM_MATRIX.map((team) => <article className="employee" key={team.teamId}><strong>{team.name}</strong><p className="muted">{team.actorId} · {team.teamId}</p><p className="muted">{team.capabilities.join(" · ")}</p><p className="muted">{team.constraints.join(" · ")}</p></article>)}</div></section>
                  </>
          
          
        </aside>
      </div>}
      <footer className="admin-footer">Billing Kill-Lock=true · ALLOW_PAID_FALLBACK=false · No deployment · Read-only dashboard</footer>
    </>}
  </main>;
}

function Metric({ value, label }: { value: number; label: string }) {
  return <div className="metric"><strong>{value}</strong><span>{label}</span></div>;
}
