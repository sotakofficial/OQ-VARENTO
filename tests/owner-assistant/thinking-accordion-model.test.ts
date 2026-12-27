import { describe, expect, it } from "vitest";
import {
  safeThinkingReference,
  safeThinkingStep
} from "../../packages/owner-assistant/src/thinking-accordion-model";

describe("P1-3 thinking accordion safe summaries", () => {
  it("redacts credentials, email addresses, stack traces, and code blocks", () => {
    const safe = safeThinkingStep({
      id: "step-1",
      label: "فحص",
      status: "completed",
      summary: "token=supersecret123 admin@example.com Error: failed\n    at run (/srv/app.ts:4:2) ```private source```"
    });
    expect(safe.summary).not.toContain("supersecret123");
    expect(safe.summary).not.toContain("admin@example.com");
    expect(safe.summary).not.toContain("/srv/app.ts");
    expect(safe.summary).not.toContain("private source");
    expect(safe.summary).toContain("[REDACTED]");
  });

  it("allows only HTTPS references and sanitizes labels", () => {
    expect(safeThinkingReference({ id: "a", label: "مستند آمن", href: "https://example.com/docs" }).href)
      .toBe("https://example.com/docs");
    expect(safeThinkingReference({ id: "b", label: "secret=unsafe", href: "javascript:alert(1)" }))
      .toEqual({ id: "b", label: "[REDACTED]" });
  });

  it("keeps the model limited to action summaries and statuses", () => {
    const safe = safeThinkingStep({ id: "2", label: "تشغيل الاختبارات", status: "running", summary: "جارٍ فحص الحزمة" });
    expect(safe).toEqual({ id: "2", label: "تشغيل الاختبارات", status: "running", summary: "جارٍ فحص الحزمة" });
  });
});
