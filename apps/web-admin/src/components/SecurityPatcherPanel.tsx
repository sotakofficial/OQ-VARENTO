"use client";

import React, { useState } from "react";

export type PatchStatus = "DETECTED" | "SANDBOX_TESTED" | "AWAITING_OWNER_APPROVAL";

export interface SecurityFinding {
  id: string;
  name: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: PatchStatus;
  detail: string;
}

export interface SecurityPatcherPanelProps {
  onRunScan: () => Promise<SecurityFinding[]>;
  onPreparePatch: (findingIds: string[]) => Promise<void>;
}

const initialFindings: SecurityFinding[] = [
  { id: "ssrf", name: "SSRF", severity: "CRITICAL", status: "DETECTED", detail: "التحقق من وجهات طلبات الشبكة والخروج إلى عناوين داخلية." },
  { id: "prompt-injection", name: "Prompt Injection", severity: "HIGH", status: "DETECTED", detail: "عزل التعليمات غير الموثوقة عن سياسات النظام وأوامر الأدوات." },
  { id: "memory-leak", name: "Memory Leak", severity: "HIGH", status: "DETECTED", detail: "فحص حدود الذاكرة وعزل بيانات المستأجرين والجلسات." },
  { id: "rbac", name: "RBAC", severity: "HIGH", status: "DETECTED", detail: "اختبار صلاحيات الأدوار ومنع تصعيد الامتيازات." },
  { id: "secret-exposure", name: "Secret Exposure", severity: "CRITICAL", status: "DETECTED", detail: "منع ظهور الأسرار في السجلات والواجهات وبيانات الموظفين." },
];

const statusLabels: Record<PatchStatus, string> = {
  DETECTED: "تم الرصد",
  SANDBOX_TESTED: "اختُبرت في Sandbox",
  AWAITING_OWNER_APPROVAL: "بانتظار موافقة المالك",
};

export default function SecurityPatcherPanel({
  onRunScan,
  onPreparePatch,
}: SecurityPatcherPanelProps) {
  const [findings, setFindings] = useState(initialFindings);
  const [selected, setSelected] = useState<string[]>(initialFindings.map((item) => item.id));
  const [busy, setBusy] = useState<"scan" | "patch" | null>(null);
  const [feedback, setFeedback] = useState("هذه قائمة عرض أولية؛ لا تمثل نتائج فحص حي حتى يتصل بها محرك الفحص.");

  function toggle(id: string) {
    setSelected((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : [...current, id]);
  }

  async function runScan() {
    setBusy("scan");
    setFeedback("");
    try {
      const result = await onRunScan();
      if (!Array.isArray(result) || result.length === 0) {
        setFeedback("لم يرجع محرك الفحص نتائج قابلة للتحقق؛ لم تتغير حالات الثغرات.");
        return;
      }
      setFindings(result);
      setFeedback("تم استلام نتائج الفحص من الخدمة المتصلة.");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "تعذر الاتصال بمحرك الفحص. لم يتم الادعاء بإتمام الفحص.");
    } finally {
      setBusy(null);
    }
  }

  async function preparePatch() {
    if (selected.length === 0) {
      setFeedback("اختر ثغرة واحدة على الأقل لتجهيز رقعة معزولة.");
      return;
    }
    const blocked = findings.filter((item) => selected.includes(item.id) && item.status !== "SANDBOX_TESTED");
    if (blocked.length > 0) {
      setFeedback("يجب أن تجتاز الثغرات المختارة اختبارات Sandbox قبل تجهيز طلب الرقعة.");
      return;
    }
    setBusy("patch");
    setFeedback("");
    try {
      await onPreparePatch(selected);
      setFindings((current) => current.map((item) => selected.includes(item.id)
        ? { ...item, status: "AWAITING_OWNER_APPROVAL" }
        : item));
      setFeedback("تم إرسال الرقعة إلى مسار مراجعة المالك؛ لم يتم اعتمادها أو دمجها.");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "تعذر تجهيز الفرع المعزول.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="panel security-panel" aria-labelledby="security-patcher-title">
      <div className="panel-heading">
        <div>
          <div className="eyebrow">موظف الأمن رقم 23</div>
          <h2 id="security-patcher-title">EMP-023-SEC-PATCHER</h2>
          <p>Security Engineering · صلاحيات محدودة · لا اعتماد ذاتي ولا نشر إنتاجي</p>
        </div>
        <span className="state-pill state-pill--sandbox">SANDBOX_MOCK</span>
      </div>

      <div className="finding-list">
        {findings.map((finding) => (
          <label className="finding-row" key={finding.id}>
            <input type="checkbox" checked={selected.includes(finding.id)}
              onChange={() => toggle(finding.id)} />
            <span className="finding-copy">
              <strong>{finding.name}</strong>
              <small>{finding.detail}</small>
            </span>
            <span className={\`severity severity--\${finding.severity.toLowerCase()}\`}>{finding.severity}</span>
            <span className={\`patch-state patch-state--\${finding.status.toLowerCase()}\`}>{statusLabels[finding.status]}</span>
          </label>
        ))}
      </div>

      <div className="security-actions">
        <button className="button button--quiet" disabled={busy !== null}
          onClick={() => void runScan()}>
          {busy === "scan" ? "جارٍ الفحص…" : "تشغيل فحص أمني"}
        </button>
        <button className="button button--gold" disabled={busy !== null}
          onClick={() => void preparePatch()}>
          {busy === "patch" ? "جارٍ تجهيز الفرع…" : "تجهيز رقعة على فرع معزول"}
        </button>
      </div>
      {feedback && <p className="inline-feedback" aria-live="polite">{feedback}</p>}
      <p className="approval-footnote">EMP-023 يستطيع الفحص والاختبار وتجهيز فرع وطلب مراجعة فقط. لا يستطيع Approve أو Merge أو Deploy أو فك القفل المالي أو قراءة قيم الأسرار.</p>
    </section>
  );
}
