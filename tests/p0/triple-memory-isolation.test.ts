import { describe, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";
import {
  TripleMemoryGuard,
  type D1MemoryDatabase,
  type MemoryAuditSink,
  type MemoryScope,
  type MemoryWriteRequest,
  type RedisMemoryAdapter,
  type VectorMemoryAdapter
} from "../../packages/agents/src/triple-memory-guard";

type CapturedStatement = { sql: string; values: unknown[] };

function createHarness() {
  const statements: CapturedStatement[] = [];
  const d1 = {
    prepare(sql: string) {
      let values: unknown[] = [];
      const statement = {
        bind(...next: unknown[]) { values = next; return statement; },
        async run() { statements.push({ sql, values }); return { success: true }; },
        async all() { statements.push({ sql, values }); return { results: [] }; }
      };
      return statement;
    }
  };
  const redis: RedisMemoryAdapter = {
    set: async () => undefined, get: async () => null, del: async () => 0, scan: async () => []
  };
  const vectors: VectorMemoryAdapter = {
    upsert: async () => undefined, query: async () => [], delete: async () => undefined, list: async () => []
  };
  const audit: MemoryAuditSink = { append: async () => undefined, list: async () => [] };
  return {
    guard: new TripleMemoryGuard(redis, vectors, d1 as unknown as D1MemoryDatabase, audit),
    statements
  };
}

const scope: MemoryScope = { tenantId: "tenant-a", projectId: "project-a", employeeId: "employee-a" };
const request: MemoryWriteRequest = {
  scope, layer: "EPISODIC", key: "decision-1", value: "Approved project decision",
  source: "user_explicit", sensitivity: "normal", explicitConsent: true
};

describe("P0 triple-memory D1 isolation", () => {
  it("persists tenant_id, project_id, and employee_agent_id on both memory and creation-event rows", async () => {
    vi.stubGlobal("crypto", webcrypto);
    try {
      const { guard, statements } = createHarness();
      await guard.write(request);
      expect(statements).toHaveLength(2);
      expect(statements[0]!.sql).toContain("tenant_id, project_id, employee_agent_id");
      expect(statements[0]!.values.slice(1, 4)).toEqual(["tenant-a", "project-a", "employee-a"]);
      expect(statements[1]!.sql).toContain("tenant_id, project_id, employee_agent_id");
      expect(statements[1]!.values.slice(1, 4)).toEqual(["tenant-a", "project-a", "employee-a"]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("scopes episodic reads and exports by all three identifiers", async () => {
    const { guard, statements } = createHarness();
    await guard.read(scope, "EPISODIC", "decision-1");
    await guard.export(scope);
    expect(statements).toHaveLength(2);
    for (const statement of statements) {
      expect(statement.sql).toMatch(/tenant_id = \? AND project_id = \? AND employee_agent_id = \?/);
      expect(statement.values.slice(0, 3)).toEqual(["tenant-a", "project-a", "employee-a"]);
    }
  });

  it("scopes episodic deletes and deletion-event rows by all three identifiers", async () => {
    vi.stubGlobal("crypto", webcrypto);
    try {
      const { guard, statements } = createHarness();
      await guard.delete(scope, "EPISODIC", "decision-1");
      expect(statements).toHaveLength(2);
      expect(statements[0]!.sql).toMatch(/tenant_id = \? AND project_id = \? AND employee_agent_id = \?/);
      expect(statements[0]!.values.slice(0, 3)).toEqual(["tenant-a", "project-a", "employee-a"]);
      expect(statements[1]!.sql).toContain("tenant_id, project_id, employee_agent_id");
      expect(statements[1]!.values.slice(1, 4)).toEqual(["tenant-a", "project-a", "employee-a"]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
