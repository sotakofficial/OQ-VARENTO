import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { appendHoneypotEvidence, verifyHoneypotEvidenceChain } from "../../packages/security/src/honeypot-evidence-ledger";
import type { AppendOnlyHoneypotStore, HoneypotEvidenceRecord } from "../../packages/security/src/honeypot-evidence-ledger";
import type { ProtectionScope } from "../../packages/security/src/protection-teams";

const scope: ProtectionScope = {
  tenant_id: "tenant-a",
  project_id: "project-a",
  employee_agent_id: "SEC-HONEYPOT-001"
};

class IsolatedAppendOnlyStore implements AppendOnlyHoneypotStore {
  readonly records: HoneypotEvidenceRecord[] = [];
  async list(requested: ProtectionScope) {
    return this.records.filter((record) =>
      record.scope.tenant_id === requested.tenant_id &&
      record.scope.project_id === requested.project_id &&
      record.scope.employee_agent_id === requested.employee_agent_id
    );
  }
  async append(record: HoneypotEvidenceRecord, expectedPreviousHash: string) {
    const current = this.records[this.records.length - 1];
    const head = current?.record_hash || "0".repeat(64);
    if (head !== expectedPreviousHash || record.previous_hash !== expectedPreviousHash ||
        record.sequence !== this.records.length + 1) throw new Error("HONEYPOT_COMPARE_AND_APPEND_CONFLICT");
    this.records.push(record);
  }
}

describe("Honeypot durable evidence ledger", () => {
  it("builds and verifies an append-only SHA-256 chain", async () => {
    const store = new IsolatedAppendOnlyStore();
    const first = await appendHoneypotEvidence(store, { environment: "STAGING", scope }, {
      event_id: "event-1", observed_at: "2026-12-28T00:00:00.000Z",
      signal_type: "credential_probe", evidence_digest: "a".repeat(64)
    });
    const second = await appendHoneypotEvidence(store, { environment: "STAGING", scope }, {
      event_id: "event-2", observed_at: "2026-12-28T00:00:01.000Z",
      signal_type: "path_probe", evidence_digest: "b".repeat(64)
    });
    expect(first.sequence).toBe(1);
    expect(second.sequence).toBe(2);
    expect(second.previous_hash).toBe(first.record_hash);
    await expect(verifyHoneypotEvidenceChain(store.records, scope)).resolves.toMatchObject({
      valid: true, count: 2, headHash: second.record_hash
    });
  });

  it("rejects stale compare-and-append attempts without mutating the ledger", async () => {
    const store = new IsolatedAppendOnlyStore();
    await appendHoneypotEvidence(store, { environment: "STAGING", scope }, {
      event_id: "event-1", observed_at: "2026-12-28T00:00:00.000Z",
      signal_type: "credential_probe", evidence_digest: "a".repeat(64)
    });
    const before = store.records.length;
    const valid = await appendHoneypotEvidence(store, { environment: "STAGING", scope }, {
      event_id: "event-2", observed_at: "2026-12-28T00:00:01.000Z",
      signal_type: "path_probe", evidence_digest: "b".repeat(64)
    });
    await expect(store.append(valid, "0".repeat(64))).rejects.toThrow("HONEYPOT_COMPARE_AND_APPEND_CONFLICT");
    expect(store.records).toHaveLength(before + 1);
  });

  it("runs SQLite integration checks for the immutable D1 tables and atomic head compare", () => {
    const result = spawnSync("python3", ["tests/schema_migration_0034_test.py"], { encoding: "utf8" });
    expect(result.status, result.stderr || result.stdout).toBe(0);
  });
});
