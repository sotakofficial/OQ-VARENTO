"use client";

import React, { useMemo, useState } from "react";

type EmployeeStatus = "SANDBOX_MOCK" | "BETA_STAGING" | "LOCKED";
type Employee = {
  code: string;
  name: string;
  specialty: string;
  status: EmployeeStatus;
  allowedTools: string[];
  defaultQuota: { tasksPerDay: number; maxParallel: number };
};

const employees: Employee[] = [
  { code: "EMP-001", name: "Strategy Lead", specialty: "Channel strategy and operating plans", status: "SANDBOX_MOCK", allowedTools: [], defaultQuota: { tasksPerDay: 4, maxParallel: 1 } },
  { code: "EMP-002", name: "Trend and Research Analyst", specialty: "Trend discovery and evidence synthesis", status: "SANDBOX_MOCK", allowedTools: [], defaultQuota: { tasksPerDay: 8, maxParallel: 2 } },
  { code: "EMP-003", name: "Content Planner", specialty: "Editorial calendars and planning", status: "SANDBOX_MOCK", allowedTools: [], defaultQuota: { tasksPerDay: 8, maxParallel: 2 } },
  { code: "EMP-004", name: "Scriptwriter and Story Editor", specialty: "Scripts and narrative editing", status: "SANDBOX_MOCK", allowedTools: [], defaultQuota: { tasksPerDay: 10, maxParallel: 2 } },
  { code: "EMP-005", name: "Creative Producer", specialty: "Creative direction and production briefs", status: "SANDBOX_MOCK", allowedTools: [], defaultQuota: { tasksPerDay: 6, maxParallel: 2 } },
  { code: "EMP-006", name: "Video and Audio Editor", specialty: "Media edit planning", status: "LOCKED", allowedTools: [], defaultQuota: { tasksPerDay: 4, maxParallel: 1 } },
  { code: "EMP-007", name: "Thumbnail and Design Specialist", specialty: "Visual design briefs", status: "SANDBOX_MOCK", allowedTools: [], defaultQuota: { tasksPerDay: 8, maxParallel: 2 } },
  { code: "EMP-008", name: "SEO and Metadata Specialist", specialty: "SEO and metadata", status: "SANDBOX_MOCK", allowedTools: [], defaultQuota: { tasksPerDay: 10, maxParallel: 2 } },
  { code: "EMP-009", name: "Publishing and Scheduling Operator", specialty: "Publishing preparation", status: "LOCKED", allowedTools: [], defaultQuota: { tasksPerDay: 4, maxParallel: 1 } },
  { code: "EMP-010", name: "Community Manager", specialty: "Community response drafts", status: "SANDBOX_MOCK", allowedTools: [], defaultQuota: { tasksPerDay: 12, maxParallel: 2 } },
  { code: "EMP-011", name: "Analytics and Growth Analyst", specialty: "Performance analysis", status: "SANDBOX_MOCK", allowedTools: [], defaultQuota: { tasksPerDay: 6, maxParallel: 2 } },
  { code: "EMP-012", name: "Safety, Copyright and Policy Reviewer", specialty: "Safety and rights review", status: "BETA_STAGING", allowedTools: [], defaultQuota: { tasksPerDay: 8, maxParallel: 2 } },
  { code: "EMP-013", name: "Monetization and Partnerships Analyst", specialty: "Monetization research", status: "LOCKED", allowedTools: [], defaultQuota: { tasksPerDay: 4, maxParallel: 1 } },
  { code: "EMP-014", name: "Repurposing and Localization Specialist", specialty: "Localization", status: "SANDBOX_MOCK", allowedTools: [], defaultQuota: { tasksPerDay: 10, maxParallel: 2 } },
  { code: "EMP-015", name: "Channel QA Auditor", specialty: "Independent quality audit", status: "BETA_STAGING", allowedTools: [], defaultQuota: { tasksPerDay: 8, maxParallel: 2 } },
  { code: "EMP-016", name: "Software Engineering Specialist", specialty: "Application engineering", status: "LOCKED", allowedTools: [], defaultQuota: { tasksPerDay: 4, maxParallel: 1 } },
  { code: "EMP-017", name: "Quality Assurance Engineer", specialty: "Test design and regression", status: "BETA_STAGING", allowedTools: [], defaultQuota: { tasksPerDay: 6, maxParallel: 2 } },
  { code: "EMP-018", name: "Data Engineering Specialist", specialty: "Data modelling and quality", status: "LOCKED", allowedTools: [], defaultQuota: { tasksPerDay: 4, maxParallel: 1 } },
  { code: "EMP-019", name: "Finance Operations Specialist", specialty: "Reconciliation preparation", status: "LOCKED", allowedTools: [], defaultQuota: { tasksPerDay: 3, maxParallel: 1 } },
  { code: "EMP-020", name: "Operations Specialist", specialty: "Operational planning", status: "SANDBOX_MOCK", allowedTools: [], defaultQuota: { tasksPerDay: 6, maxParallel: 2 } },
  { code: "EMP-021", name: "Research Specialist", specialty: "Evidence validation", status: "SANDBOX_MOCK", allowedTools: [], defaultQuota: { tasksPerDay: 8, maxParallel: 2 } },
  { code: "EMP-022", name: "Trend Intelligence Specialist", specialty: "Trend signals and forecasting", status: "SANDBOX_MOCK", allowedTools: [], defaultQuota: { tasksPerDay: 8, maxParallel: 2 } },
  { code: "EMP-023", name: "Autonomous Security and Vulnerability Patcher", specialty: "Security evidence and patch preparation", status: "BETA_STAGING", allowedTools: ["security:evidence:read", "security:test:approved", "security:patch:prepare", "security:kill-switch:recommend"], defaultQuota: { tasksPerDay: 2, maxParallel: 1 } }
];

const marketplaceItems = [
  { id: "market-001", name: "Research Assistant", detail: "Research and source synthesis", status: "SANDBOX_MOCK" as const },
  { id: "market-002", name: "Content Planner", detail: "Editorial planning", status: "SANDBOX_MOCK" as const },
  { id: "market-003", name: "Advanced Publishing Operator", detail: "External publishing integration", status: "LOCKED" as const }
];

const styles: Record<string, React.CSSProperties> = {
  shell: { background: "#070A12", color: "#F4F1E8", minHeight: "100%", padding: 20, direction: "rtl", fontFamily: "Inter, sans-serif" },
  panel: { background: "#0F1422", border: "1px solid rgba(212,175,55,.24)", borderRadius: 16, padding: 16, marginBottom: 16 },
  heading: { color: "#D4AF37", margin: "0 0 12px" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(230px,1fr))", gap: 12 },
  item: { background: "#111827", border: "1px solid #263244", borderRadius: 12, padding: 12 },
  button: { background: "#D4AF37", color: "#070A12", border: 0, borderRadius: 9, padding: "9px 13px", cursor: "pointer", fontWeight: 700 },
  secondary: { background: "transparent", color: "#D4AF37", border: "1px solid #8B7430", borderRadius: 9, padding: "8px 12px", cursor: "pointer" },
  input: { display: "block", width: "100%", boxSizing: "border-box", margin: "6px 0 12px", padding: 10, borderRadius: 8, border: "1px solid #334155", background: "#070A12", color: "#F4F1E8" },
  muted: { color: "#9CA3AF", fontSize: 13 },
  tag: { display: "inline-block", border: "1px solid #8B7430", color: "#D4AF37", borderRadius: 20, padding: "3px 8px", fontSize: 11, marginInlineStart: 8 }
};

export default function EmployeesStudio() {
  const [query, setQuery] = useState("");
  const [employeeName, setEmployeeName] = useState("");
  const [role, setRole] = useState("");
  const [tools, setTools] = useState("");
  const [dailyLimit, setDailyLimit] = useState(3);
  const [parallelLimit, setParallelLimit] = useState(1);
  const [message, setMessage] = useState("كل التجارب هنا محاكاة محلية فقط؛ لا يتم تشغيل أدوات خارجية.");
  const [memory, setMemory] = useState([
    { id: "mem-01", layer: "SHORT_TERM", key: "active-task", value: "Sandbox task context", sensitive: false },
    { id: "mem-02", layer: "SEMANTIC", key: "project-preferences", value: "Arabic RTL interface", sensitive: false },
    { id: "mem-03", layer: "EPISODIC", key: "previous-review", value: "Approved test evidence reference", sensitive: false }
  ]);

  const visibleEmployees = useMemo(
    () => employees.filter((employee) => employee.name.toLowerCase().includes(query.toLowerCase()) || employee.code.toLowerCase().includes(query.toLowerCase())),
    [query]
  );

  function createEmployeePreview() {
    if (!employeeName.trim() || !role.trim()) {
      setMessage("اكتب اسم الموظف والدور أولاً.");
      return;
    }
    setMessage(`تم إنشاء معاينة ${employeeName.trim()} بدور ${role.trim()}؛ الأدوات: ${tools.trim() || "لا توجد"}. الحدود: ${dailyLimit} مهام يومياً، ${parallelLimit} بالتوازي. لم يتم التفعيل.`);
  }

  function runSandbox(name: string) {
    setMessage(`SANDBOX_MOCK: تمت محاكاة تجربة الموظف ${name}. لم يتم استدعاء أي مزود أو أداة خارجية.`);
  }

  function exportMemory() {
    const payload = JSON.stringify(memory, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "oq-varento-employee-memory-export.json";
    anchor.click();
    URL.revokeObjectURL(url);
    setMessage("تم تجهيز تصدير الذاكرة المعروضة في هذه المعاينة.");
  }

  return (
    <main style={styles.shell}>
      <header style={styles.panel}>
        <h1 style={styles.heading}>استوديو الموظفين الذكيين</h1>
        <p style={styles.muted}>منشئ الموظفين ومتجرهم وذاكرتهم — مساحة المستخدم الشخصية منفصلة عن لوحة المالك.</p>
        <span style={styles.tag}>تجربة مجانية فقط</span>
        <span style={styles.tag}>Billing Kill-Lock: ON</span>
      </header>

      <section style={styles.panel}>
        <h2 style={styles.heading}>الموظفون المتاحون</h2>
        <input style={styles.input} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث بالاسم أو الكود" aria-label="بحث الموظفين" />
        <div style={styles.grid}>
          {visibleEmployees.map((employee) => (
            <article key={employee.code} style={styles.item}>
              <strong>{employee.name}</strong>
              <p style={styles.muted}>{employee.code} · {employee.specialty}</p>
              <span style={styles.tag}>{employee.status}</span>
              <p style={styles.muted}>الأدوات المسموحة: {employee.allowedTools.length ? employee.allowedTools.join("، ") : "لا توجد — Deny by default"}</p>
              <p style={styles.muted}>الحصة: {employee.defaultQuota.tasksPerDay} مهام/يوم · توازي {employee.defaultQuota.maxParallel}</p>
              <button style={styles.secondary} onClick={() => runSandbox(employee.name)} disabled={employee.status === "LOCKED"}>تجربة Sandbox</button>
            </article>
          ))}
        </div>
      </section>

      <section style={styles.panel}>
        <h2 style={styles.heading}>منشئ موظف بدون كود</h2>
        <label>اسم الموظف<input style={styles.input} value={employeeName} onChange={(event) => setEmployeeName(event.target.value)} /></label>
        <label>الدور والتخصص<input style={styles.input} value={role} onChange={(event) => setRole(event.target.value)} /></label>
        <label>الأدوات المطلوبة (كل أداة تحتاج اعتماداً منفصلاً)<input style={styles.input} value={tools} onChange={(event) => setTools(event.target.value)} placeholder="مثال: research:read" /></label>
        <div style={styles.grid}>
          <label>المهام يومياً<input style={styles.input} type="number" min={1} max={20} value={dailyLimit} onChange={(event) => setDailyLimit(Math.max(1, Math.min(20, Number(event.target.value))))} /></label>
          <label>الحد الأقصى للتوازي<input style={styles.input} type="number" min={1} max={4} value={parallelLimit} onChange={(event) => setParallelLimit(Math.max(1, Math.min(4, Number(event.target.value))))} /></label>
        </div>
        <button style={styles.button} onClick={createEmployeePreview}>إنشاء معاينة الموظف</button>
      </section>

      <section style={styles.panel}>
        <h2 style={styles.heading}>الذاكرة الثلاثية المعزولة</h2>
        <p style={styles.muted}>بيانات العرض تجريبية. العرض والحذف والتصدير هنا لا تصل إلى ذاكرة الحساب الحقيقية.</p>
        <div style={styles.grid}>
          {memory.map((entry) => (
            <article key={entry.id} style={styles.item}>
              <strong>{entry.layer}</strong>
              <p>{entry.key}</p>
              <p style={styles.muted}>{entry.value}</p>
              <button style={styles.secondary} onClick={() => setMemory((current) => current.filter((item) => item.id !== entry.id))}>حذف من المعاينة</button>
            </article>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
          <button style={styles.secondary} onClick={exportMemory}>تصدير الذاكرة</button>
          <button style={styles.secondary} onClick={() => runSandbox("Triple Memory Guard")}>اختبار الذاكرة في Sandbox</button>
        </div>
      </section>

      <section style={styles.panel}>
        <h2 style={styles.heading}>متجر الموظفين</h2>
        <p style={styles.muted}>تجربة مجانية فقط. الشراء والاشتراكات والتأجير والعمولات وسحب الأرباح مقفلة.</p>
        <div style={styles.grid}>
          {marketplaceItems.map((item) => (
            <article key={item.id} style={styles.item}>
              <strong>{item.name}</strong>
              <p style={styles.muted}>{item.detail}</p>
              <span style={styles.tag}>{item.status}</span>
              {item.status === "SANDBOX_MOCK" ? (
                <button style={styles.secondary} onClick={() => runSandbox(item.name)}>تجربة مجانية</button>
              ) : <span style={styles.tag}>LOCKED</span>}
            </article>
          ))}
        </div>
        <p style={{ color: "#F59E0B", marginTop: 14 }}>الشراء: LOCKED · العمولات: LOCKED · السحب: LOCKED</p>
      </section>
      <output aria-live="polite" style={{ ...styles.panel, display: "block" }}>{message}</output>
    </main>
  );
}
