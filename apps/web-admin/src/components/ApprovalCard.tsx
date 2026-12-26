"use client";

import React, { useMemo, useState } from "react";

export type ApprovalTestStatus = "PASSED" | "FAILED" | "PENDING" | "NOT_RUN";

export interface ApprovalCardData {
  id: string;
  actionType: string;
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  repoUrl: string;
  branch: string;
  commitSha: string;
  testStatus: ApprovalTestStatus;
  rollbackPlan: string;
  expiresAt: string;
  projectId: string;
  signature: string;
}

export interface ApprovalCardProps {
  approval: ApprovalCardData;
  onApprove: (approval: ApprovalCardData) => void | Promise<void>;
  onReject: (approval: ApprovalCardData) => void | Promise<void>;
  onModify: (approval: ApprovalCardData) => void | Promise<void>;
  now?: number;
}

const riskLabels: Record<ApprovalCardData["riskLevel"], string> = {
  LOW: "منخفض",
  MEDIUM: "متوسط",
  HIGH: "مرتفع",
  CRITICAL: "حرج",
};

export default function ApprovalCard({
  approval,
  onApprove,
  onReject,
  onModify,
  now,
}: ApprovalCardProps) {
  const [busy, setBusy] = useState<"approve" | "reject" | "modify" | null>(null);
  const [message, setMessage] = useState("");
  const currentTime = now ?? Date.now();
  const expiresAtMs = Date.parse(approval.expiresAt);
  const expired = !Number.isFinite(expiresAtMs) || expiresAtMs <= currentTime;
  const testsPassed = approval.testStatus === "PASSED";
  const canApprove = !expired && testsPassed && busy === null;
  const expiryLabel = useMemo(() => {
    if (!Number.isFinite(expiresAtMs)) return "تاريخ انتهاء غير صالح";
    if (expired) return "منتهية الصلاحية";
    return new Intl.DateTimeFormat("ar-EG", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(expiresAtMs);
  }, [expiresAtMs, expired]);

  async function runAction(
    action: "approve" | "reject" | "modify",
    callback: (item: ApprovalCardData) => void | Promise<void>,
  ) {
    if (action === "approve" && !canApprove) return;
    setBusy(action);
    setMessage("");
    try {
      await callback(approval);
      setMessage(action === "approve" ? "تم إرسال طلب الاعتماد للمراجعة النهائية." :
        action === "reject" ? "تم إرسال قرار الرفض." : "تم فتح طلب التعديل.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذر تنفيذ الإجراء.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <article className="approval-card" aria-labelledby={\`approval-\${approval.id}\`}>
      <header className="approval-card__header">
        <div>
          <div className="eyebrow">موافقة مرتبطة ببصمة تغيير محددة</div>
          <h3 id={\`approval-\${approval.id}\`}>{approval.actionType}</h3>
        </div>
        <span className={\`risk risk--\${approval.riskLevel.toLowerCase()}\`}>
          {riskLabels[approval.riskLevel]}
        </span>
      </header>

      <dl className="approval-grid">
        <div><dt>المستودع</dt><dd className="break-all" dir="ltr">{approval.repoUrl}</dd></div>
        <div><dt>الفرع</dt><dd dir="ltr">{approval.branch}</dd></div>
        <div className="approval-grid__wide"><dt>Commit SHA</dt><dd className="mono break-all" dir="ltr">{approval.commitSha}</dd></div>
        <div><dt>حالة الاختبارات</dt><dd><span className={\`status status--\${approval.testStatus.toLowerCase()}\`}>{approval.testStatus}</span></dd></div>
        <div><dt>انتهاء الصلاحية</dt><dd className={expired ? "danger-text" : ""}>{expiryLabel}</dd></div>
        <div className="approval-grid__wide"><dt>خطة التراجع</dt><dd>{approval.rollbackPlan}</dd></div>
      </dl>

      {(!testsPassed || expired) && (
        <p className="approval-blocker" role="alert">
          {expired ? "لا يمكن اعتماد هذه الموافقة لأنها منتهية." :
            approval.testStatus === "FAILED" ? "الاعتماد محظور: الاختبارات فشلت." :
              "الاعتماد محظور حتى تكتمل الاختبارات بنجاح."}
        </p>
      )}

      <div className="approval-actions">
        <button className="button button--gold" disabled={!canApprove}
          onClick={() => void runAction("approve", onApprove)}>
          {busy === "approve" ? "جارٍ الإرسال…" : "Approve"}
        </button>
        <button className="button button--danger" disabled={busy !== null}
          onClick={() => void runAction("reject", onReject)}>
          {busy === "reject" ? "جارٍ الإرسال…" : "Reject"}
        </button>
        <button className="button button--quiet" disabled={busy !== null}
          onClick={() => void runAction("modify", onModify)}>
          {busy === "modify" ? "جارٍ الفتح…" : "Modify"}
        </button>
      </div>
      {message && <p className="inline-feedback" aria-live="polite">{message}</p>}
      <p className="approval-footnote">الاعتماد الظاهر هنا لا ينفّذ الدمج أو النشر. الخادم يعيد التحقق من الجلسة و2FA والتوقيع والصلاحية وبصمة الـCommit قبل أي إجراء.</p>
    </article>
  );
}
