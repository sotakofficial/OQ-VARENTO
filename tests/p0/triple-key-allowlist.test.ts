import { describe, it, expect } from "vitest";
import { IsolationViolation, scopedSql, type IsolationScope } from "../../cloudflare/src/db/isolation-guards";

const scope: IsolationScope = {
  tenant_id: "tenant-1",
  project_id: "project-1",
  employee_id: "employee-1",
};

describe("P0 triple-key table allowlist", () => {
  it("allows employee memory event reads with all three isolation keys appended", () => {
    const result = scopedSql(
      "employee_memory_events",
      "SELECT id,tenant_id,project_id,employee_agent_id FROM employee_memory_events WHERE id=?",
      scope,
    );
    expect(result.sql).toContain("tenant_id=? AND project_id=? AND employee_agent_id=?");
    expect(result.params).toEqual(["tenant-1", "project-1", "employee-1"]);
  });

  it("allows employee memory records but rejects tables outside the explicit allowlist", () => {
    const result = scopedSql(
      "employee_memories",
      "SELECT id,tenant_id,project_id,employee_agent_id FROM employee_memories",
      scope,
    );
    expect(result.sql).toContain("employee_memories WHERE (tenant_id=? AND project_id=? AND employee_agent_id=?)");
    expect(() => scopedSql("users", "SELECT id FROM users", scope)).toThrowError(IsolationViolation);
  });

  it("rejects SQL that could escape the triple-key predicate", () => {
    expect(() => scopedSql("employee_memory_events", "SELECT id FROM employee_memory_events WHERE id=? OR 1=1", scope))
      .toThrowError(IsolationViolation);
    expect(() => scopedSql("employee_memory_events", "SELECT id FROM employee_memory_events; SELECT * FROM users", scope))
      .toThrowError(IsolationViolation);
  });
});
