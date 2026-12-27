import { describe, expect, it } from "vitest";
import {
  PROTECTION_TEAM_MATRIX,
  assertProtectionMatrixIntegrity,
  authorizeProtectionAction,
  type ProtectionScope
} from "../../packages/security/src/protection-teams";
import {
  appendHoneypotEvidence,
  verifyHoneypotEvidence,
  type AppendOnlyHoneypotStore,
  type HoneypotEvidenceRecord
} from "../../packages/security/src/honeypot-evidence-ledger";
import { EMPLOYEE_REGISTRY } from "../../packages/agents/src/registry-23";

const scope: ProtectionScope = {
  tenant_id: "tenant-1",
  project_id: "project-1",
  employee_agent_id: "SEC-DLP-001"
};

describe("P1-2 independent protection teams", () => {
  it("defines five unique protection identities with disjoint capabilities", () => {
    expect(() => assertProtectionMatrixIntegrity()).not.toThrow();
    expect(PROTECTION_TEAM_MATRIX).toHaveLength(5);
    expect(new Set(PROTECTION_TEAM_MATRIX.map((team) => team.actorId)).size).toBe(5);
    const teamCapabilities = PROTECTION_TEAM_MATRIX.flatMap((team) => team.capabilities);
    expect(new Set(teamCapabilities).size).toBe(teamCapabilities.length);
    const operationalCapabilities = EMPLOYEE_REGISTRY.flatMap((employee) => employee.allowedTools);
    expect(teamCapabilities.some((capability) => operationalCapabilities.includes(capability))).toBe(false);
  });

  it("preserves all 23 operational employees and keeps EMP-023 independent", () => {
    expect(EMPLOYEE_REGISTRY).toHaveLength(23);
    expect(EMPLOYEE_REGISTRY.map((employee) => employee.code)).toEqual(
      Array.from({ length: 23 }, (_, i) => "EMP-" + String(i + 1).padStart(3, "0"))
    );
    expect(EMPLOYEE_REGISTRY[22]).toMatchObject({
      code: "EMP-023",
      name: "Autonomous Security and Vulnerability Patcher"
    });
    expect(PROTECTION_TEAM_MATRIX.some((team) => String(team.actorId) === "EMP-023")).toBe(false);
  });

  it("denies cross-team capability borrowing", () => {
    expect(() => authorizeProtectionAction({
      actorId: "SEC-DLP-001",
      capability: "compliance:config:read",
      environment: "STAGING",
      scope
    })).toThrow("PROTECTION_TEAM_CAPABILITY_DENIED");
    expect(() => authorizeProtectionAction({
      actorId: "SEC-COMPLIANCE-001",
      capability: "dlp:scan:ephemeral",
      environment: "STAGING",
      scope: { ...scope, employee_agent_id: "SEC-COMPLIANCE-001" }
    })).toThrow("PROTECTION_TEAM_CAPABILITY_DENIED");
  });

  it("denies production writes and forbidden privilege escalation", () => {
    expect(() => authorizeProtectionAction({
      actorId: "SEC-COMPLIANCE-001",
      capability: "production:write",
      environment: "PRODUCTION",
      scope: { ...scope, employee_agent_id: "SEC-COMPLIANCE-001" }
    })).toThrow("PROTECTION_CAPABILITY_FORBIDDEN");
  });

  it("confines Red Team to the isolated Eval Sandbox", () => {
    const redTeamScope = { ...scope, employee_agent_id: "SEC-REDTEAM-001" };
    expect(() => authorizeProtectionAction({
      actorId: "SEC-REDTEAM-001",
      capability: "redteam:eval:run",
      environment: "STAGING",
      scope: redTeamScope
    })).toThrow("PROTECTION_ENVIRONMENT_DENIED");
    expect(authorizeProtectionAction({
      actorId: "SEC-REDTEAM-001",
      capability: "redteam:eval:run",
      environment: "EVAL_SANDBOX",
      scope: redTeamScope
    }).teamId).toBe("SEC-RED-TEAM");
  });

  it.each([
    ["SEC-DLP-001", "dlp:scan:ephemeral", "STAGING"],
    ["SEC-COMPLIANCE-001", "compliance:config:read", "PRODUCTION"],
    ["SEC-REDTEAM-001", "redteam:eval:run", "EVAL_SANDBOX"],
    ["SEC-ESCALATION-001", "kill-switch:activate:scoped", "STAGING"],
    ["SEC-HONEYPOT-001", "honeypot:evidence:append", "STAGING"]
  ] as const)(
    "allows the assigned capability for %s",
    (actorId, capability, environment) => {
      const team = PROTECTION_TEAM_MATRIX.find((item) => item.actorId === actorId)!;
      expect(authorizeProtectionAction({
        actorId,
        capability,
        environment,
        scope: { ...scope, employee_agent_id: actorId }
      }).teamId).toBe(team.teamId);
    }
  );

  it.each([
    [{ tenant_id: "", project_id: "p", employee_agent_id: "SEC-DLP-001" }, "PROTECTION_SCOPE_INVALID_TENANT_ID"],
    [{ tenant_id: "t", project_id: "", employee_agent_id: "SEC-DLP-001" }, "PROTECTION_SCOPE_INVALID_PROJECT_ID"],
    [{ tenant_id: "t", project_id: "p", employee_agent_id: "" }, "PROTECTION_SCOPE_INVALID_EMPLOYEE_AGENT_ID"]
  ] as const)("rejects incomplete triple scope", (badScope, error) => {
    expect(() => authorizeProtectionAction({
      actorId: "SEC-DLP-001",
      capability: "dlp:scan:ephemeral",
      environment: "STAGING",
      scope: badScope
    })).toThrow(error);
  });

  it("rejects actor/scope employee mismatch", () => {
    expect(() => authorizeProtectionAction({
      actorId: "SEC-DLP-001",
      capability: "dlp:scan:ephemeral",
      environment: "STAGING",
      scope: { ...scope, employee_agent_id: "SEC-COMPLIANCE-001" }
    })).toThrow("PROTECTION_SCOPE_ACTOR_MISMATCH");
  });
});

class MemoryAppendOnlyStore implements AppendOnlyHoneypotStore {
  readonly records: HoneypotEvidenceRecord[] = [];
  async append(record: HoneypotEvidenceRecord, expectedPreviousHash: string): Promise<void> {
    const currentHead = this.records.at(-1)?.record_hash ?? "0".repeat(64);
    if (currentHead !== expectedPreviousHash) throw new Error("HONEYPOT_APPEND_CONFLICT");
    if (this.records.some((item) => item.event_id === record.event_id)) throw new Error("HONEYPOT_EVENT_DUPLICATE");
    this.records.push(Object.freeze(record));
  }
  async list(requestedScope: ProtectionScope): Promise<readonly HoneypotEvidenceRecord[]> {
    return this.records.filter((record) =>
      record.scope.tenant_id === requestedScope.tenant_id &&
      record.scope.project_id === requestedScope.project_id &&
      record.scope.employee_agent_id === requestedScope.employee_agent_id
    );
  }
}

describe("P1-2 Honeypot append-only SHA-256 evidence ledger", () => {
  it("appends scoped evidence and verifies its SHA-256 chain", async () => {
    const store = new MemoryAppendOnlyStore();
    const context = {
      environment: "STAGING" as const,
      scope: { ...scope, employee_agent_id: "SEC-HONEYPOT-001" }
    };
    const record = await appendHoneypotEvidence(store, context, {
      event_id: "evt-001",
      observed_at: "2026-12-27T19:00:00.000Z",
      signal_type: "credential-canary-access",
      evidence_digest: "a".repeat(64)
    });
    expect(record.sequence).toBe(1);
    expect(record.previous_hash).toBe("0".repeat(64));
    expect(record.record_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(await verifyHoneypotEvidence(store, context)).toMatchObject({
      valid: true,
      count: 1,
      headHash: record.record_hash
    });
  });

  it("rejects append with a mismatched triple scope", async () => {
    const store = new MemoryAppendOnlyStore();
    await expect(appendHoneypotEvidence(store, {
      environment: "STAGING",
      scope: { tenant_id: "tenant-1", project_id: "project-1", employee_agent_id: "SEC-DLP-001" }
    }, {
      event_id: "evt-002",
      observed_at: "2026-12-27T19:00:00.000Z",
      signal_type: "canary",
      evidence_digest: "b".repeat(64)
    })).rejects.toThrow("PROTECTION_SCOPE_ACTOR_MISMATCH");
  });

  it("detects tampering with an appended evidence record", async () => {
    const store = new MemoryAppendOnlyStore();
    const context = {
      environment: "STAGING" as const,
      scope: { ...scope, employee_agent_id: "SEC-HONEYPOT-001" }
    };
    await appendHoneypotEvidence(store, context, {
      event_id: "evt-003",
      observed_at: "2026-12-27T19:00:00.000Z",
      signal_type: "canary",
      evidence_digest: "c".repeat(64)
    });
    const original = store.records[0]!;
    store.records[0] = { ...original, signal_type: "tampered" };
    await expect(verifyHoneypotEvidence(store, context)).rejects.toThrow("HONEYPOT_SHA256_CHAIN_INVALID");
  });
});
