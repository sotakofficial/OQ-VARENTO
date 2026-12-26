import { describe, expect, it } from "vitest";
import { IsolationViolation, scopedSql } from "../../cloudflare/src/db/isolation-guards";

const scope = { tenant_id: "tenant-a", project_id: "project-a", employee_id: "employee-a" };

describe("P0 triple-key table allowlist", () => {
  it.each(["employee_memories", "employee_memory_events", "agents", "manager_assignments", "tasks", "agent_runs", "agent_jobs", "agent_job_events", "projects", "project_workspaces", "project_environments", "project_repository_connections"])(
    "accepts explicitly approved table %s",
    (table) => {
      const query = scopedSql(table, `SELECT * FROM ${table} WHERE id=?`, scope);
      expect(query.sql).toContain("tenant_id=?");
      expect(query.params).toEqual(expect.arrayContaining(["tenant-a", "project-a", "employee-a"]));
    },
  );

  it("rejects tables outside the explicit allowlist", () => {
    expect(() => scopedSql("users", "SELECT * FROM users", scope)).toThrow(IsolationViolation);
  });

  it("rejects OR predicates, comments, aliases and multi-statement SQL", () => {
    for (const sql of [
      "SELECT * FROM employee_memories WHERE tenant_id=? OR 1=1",
      "SELECT * FROM employee_memories -- bypass",
      "SELECT * FROM employee_memories m WHERE m.id=?",
      "SELECT * FROM employee_memories; DELETE FROM users",
    ]) {
      expect(() => scopedSql("employee_memories", sql, scope)).toThrow(IsolationViolation);
    }
  });
});
