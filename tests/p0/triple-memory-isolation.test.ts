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

  it("rejects each missing required scope key before any storage operation", async () => {
    const { guard, statements } = createHarness();
    const incompleteScopes = [
      { projectId: "project-a", employeeId: "employee-a" },
      { tenantId: "tenant-a", employeeId: "employee-a" },
      { tenantId: "tenant-a", projectId: "project-a" }
    ];
    for (const incomplete of incompleteScopes) {
      await expect(guard.read(incomplete as MemoryScope, "EPISODIC", "decision-1"))
        .rejects.toMatchObject({ code: "INVALID_MEMORY_SCOPE" });
      await expect(guard.export(incomplete as MemoryScope))
        .rejects.toMatchObject({ code: "INVALID_MEMORY_SCOPE" });
      await expect(guard.delete(incomplete as MemoryScope, "EPISODIC"))
        .rejects.toMatchObject({ code: "INVALID_MEMORY_SCOPE" });
    }
    expect(statements).toHaveLength(0);
  });

  it("binds every tenant, project, and employee variant independently for read, export, and delete", async () => {
    const { guard, statements } = createHarness();
    const foreignScopes: MemoryScope[] = [
      { ...scope, tenantId: "tenant-b" },
      { ...scope, projectId: "project-b" },
      { ...scope, employeeId: "employee-b" }
    ];
    for (const foreign of foreignScopes) {
      await guard.read(foreign, "EPISODIC", "decision-1");
      await guard.export(foreign);
      await guard.delete(foreign, "EPISODIC", "decision-1");
    }
    expect(statements).toHaveLength(12);
    for (let i = 0; i < foreignScopes.length; i++) {
      const expected = [foreignScopes[i]!.tenantId, foreignScopes[i]!.projectId, foreignScopes[i]!.employeeId];
      const [read, exportStatement, deletion, deletionEvent] = statements.slice(i * 4, i * 4 + 4);

      expect(read!.sql).toMatch(/^SELECT .* FROM employee_memories WHERE tenant_id = \\? AND project_id = \\? AND employee_agent_id = \\?/);
      expect(read!.values.slice(0, 3)).toEqual(expected);

      expect(exportStatement!.sql).toMatch(/^SELECT .* FROM employee_memories WHERE tenant_id = \\? AND project_id = \\? AND employee_agent_id = \\?/);
      expect(exportStatement!.values.slice(0, 3)).toEqual(expected);

      expect(deletion!.sql).toMatch(/^DELETE FROM employee_memories WHERE tenant_id = \\? AND project_id = \\? AND employee_agent_id = \\?/);
      expect(deletion!.values.slice(0, 3)).toEqual(expected);

      expect(deletionEvent!.sql).toMatch(/^INSERT INTO employee_memory_events \\(id, tenant_id, project_id, employee_agent_id, event_type, metadata_json\\) VALUES \\(\\?, \\?, \\?, \\?, 'deleted', \\?\\)$/);
      expect(deletionEvent!.values.slice(1, 4)).toEqual(expected);
    }
  });

  it("records project_id in the delete-all event INSERT with matching placeholder bindings", async () => {
    const { guard, statements } = createHarness();
    vi.stubGlobal("crypto", webcrypto);
    try {
      await guard.delete(scope, "EPISODIC");
      const event = statements.find(statement => statement.sql.includes("INSERT INTO employee_memory_events"));
      expect(event).toBeDefined();
      expect(event!.sql).toContain("tenant_id, project_id, employee_agent_id");
      expect(event!.values.slice(1, 4)).toEqual(["tenant-a", "project-a", "employee-a"]);
      expect(event!.sql.split("?").length - 1).toBe(event!.values.length);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
