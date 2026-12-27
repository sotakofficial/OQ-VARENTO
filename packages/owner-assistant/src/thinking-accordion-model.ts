import { redactSensitiveText } from "../../security/src/dlp-redactor";

export type ThinkingStepStatus = "queued" | "running" | "completed" | "blocked";
export interface ThinkingStepView {
  readonly id: string;
  readonly label: string;
  readonly status: ThinkingStepStatus;
  /** Public action summary only. Never pass hidden reasoning or raw tool traces. */
  readonly summary?: string;
}
export interface ThinkingReferenceView {
  readonly id: string;
  readonly label: string;
  readonly href?: string;
}

const STACK_TRACE = /(?:\bat\s+[^\n]+\([^\n]+:\d+:\d+\)|\b(?:Error|TypeError|ReferenceError):[^\n]*(?:\n\s+at\s+[^\n]+)+)/g;

export function safeThinkingSummary(value: string): string {
  return redactSensitiveText(value)
    .replace(/```[\s\S]*?```/g, "[كتلة كود محجوبة]")
    .replace(/`[^`\n]+`/g, "[كود محجوب]")
    .replace(STACK_TRACE, "[تفاصيل تقنية داخلية محجوبة]")
    .replace(/\b(?:skipped|authorization|cookie|set-cookie|stack trace)\b/gi, "[معلومة داخلية محجوبة]")
    .slice(0, 600);
}

export function safeThinkingStep(step: ThinkingStepView): ThinkingStepView {
  return {
    id: step.id,
    label: safeThinkingSummary(step.label),
    status: step.status,
    ...(step.summary ? { summary: safeThinkingSummary(step.summary) } : {})
  };
}

export function safeThinkingReference(reference: ThinkingReferenceView): ThinkingReferenceView {
  const href = reference.href;
  const safeHref = href && /^https:\/\//i.test(href) ? href : undefined;
  return {
    id: reference.id,
    label: safeThinkingSummary(reference.label),
    ...(safeHref ? { href: safeHref } : {})
  };
}
