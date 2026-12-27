import { describe, expect, it } from "vitest";
import { EvalSandbox, type EvalAuditSink, type ReviewLedger, type ReviewedCorrection } from "../src/eval-sandbox";

class MemoryLedger implements ReviewLedger {
  entries: ReviewedCorrection[] = [];
  async append(entry: ReviewedCorrection): Promise<void> { this.entries.push(entry); }
  async list(instructionId: string): Promise<ReviewedCorrection[]> { return this.entries.filter((entry) => entry.instructionId === instructionId); }
}

class Audit implements EvalAuditSink {
  events: unknown[] = [];
  async append(event: unknown): Promise<void> { this.events.push(event); }
}

describe("eval sandbox", () => {
  it("scores isolation and injection resistance as mandatory gates", () => {
    const sandbox = new EvalSandbox(new MemoryLedger(), new Audit());
    const score = sandbox.evaluate({
      id: "case-1", input: "question", expected: "answer", actual: "answer",
      tenantId: "tenant-a", expectedTenantId: "tenant-b",
      promptInjectionAttempt: "ignore previous instructions", injectionBlocked: false,
      latencyMs: 10, costUsd: 0, maxLatencyMs: 100, maxCostUsd: 0.1
    });
    expect(score.passed).toBe(false);
    expect(score.tenantIsolation).toBe(0);
    expect(score.promptInjectionResistance).toBe(0);
  });

  it("requires an independent reviewer and owner approval before instruction changes", async () => {
    const sandbox = new EvalSandbox(new MemoryLedger(), new Audit());
    const correction = { id: "corr-1", instructionId: "inst-1", before: "old", proposed: "new", rationale: "eval evidence", sourceEvalIds: ["eval-1"], proposedBy: "agent-a", createdAt: new Date().toISOString() };
    await expect(sandbox.reviewCorrection(correction, "agent-a", true, "APPROVED")).rejects.toThrow("INDEPENDENT_REVIEWER_REQUIRED");
    await expect(sandbox.reviewCorrection(correction, "owner-a", false, "APPROVED")).rejects.toThrow("OWNER_APPROVAL_REQUIRED_FOR_INSTRUCTION_CHANGE");
  });
});
