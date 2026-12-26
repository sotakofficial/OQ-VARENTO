export interface IsolationScope {
  tenant_id: string;
  project_id: string;
  employee_id: string;
}
export class IsolationViolation extends Error {
  constructor(public readonly code: string, message: string) { super(message); this.name = "IsolationViolation"; }
}
const ID = /^[A-Za-z0-9_-]{1,128}$/;
const MEMORY_TABLES = new Set(["employee_memories", "employee_memory_events", "manager_private_context"]);
const EMPLOYEE_TABLES = new Set(["agents", "manager_assignments", "employee_evaluations", "employee_tool_grants"]);
const PROJECT_TABLES = new Set(["projects", "project_workspaces", "project_environments", "project_repository_connections"]);

export function assertTripleScope(scope: IsolationScope): IsolationScope {
  for (const [key, value] of Object.entries(scope)) {
    if (typeof value !== "string" || !ID.test(value)) throw new IsolationViolation("scope_identifier_invalid", key + " must be a non-empty bounded identifier.");
  }
  return scope;
}

export function assertScopedRecord<T extends Record<string, unknown>>(record: T, scope: IsolationScope): T {
  assertTripleScope(scope);
  if (record.tenant_id !== scope.tenant_id || record.project_id !== scope.project_id || record.employee_id !== scope.employee_id) {
    throw new IsolationViolation("cross_scope_record_rejected", "Record tenant, project and employee keys must all match the authenticated scope.");
  }
  return record;
}

export function assertScopedRecords<T extends Record<string, unknown>>(records: readonly T[], scope: IsolationScope): readonly T[] {
  for (const record of records) assertScopedRecord(record, scope);
  return records;
}

export function scopedSql(table: string, sql: string, scope: IsolationScope): { sql: string; params: readonly string[] } {
  assertTripleScope(scope);
  if (!MEMORY_TABLES.has(table) && !EMPLOYEE_TABLES.has(table) && !PROJECT_TABLES.has(table)) {
    throw new IsolationViolation("scope_table_not_allowlisted", "The requested table is not an approved memory, employee or project table.");
  }
  const normalized = sql.trim();
  if (!new RegExp("\\b(?:FROM|UPDATE|INTO)\\s+" + table + "\\b", "i").test(normalized)) {
    throw new IsolationViolation("scope_sql_table_mismatch", "SQL must target the table declared by the caller.");
  }
  if (/;|--|\/\*/.test(normalized)) throw new IsolationViolation("scope_sql_multiple_statements", "Scoped SQL must be one statement without comments.");
  const where = /\\bWHERE\\b/i.test(normalized);
  const clause = "tenant_id=? AND project_id=? AND employee_id=?";
  const insertion = where ? " AND " + clause : " WHERE " + clause;
  const orderAt = normalized.search(/\\b(ORDER\\s+BY|GROUP\\s+BY|LIMIT|RETURNING)\\b/i);
  const scoped = orderAt < 0
    ? normalized + insertion
    : normalized.slice(0, orderAt) + insertion + " " + normalized.slice(orderAt);
  return { sql: scoped, params: [scope.tenant_id, scope.project_id, scope.employee_id] };
}

export async function assertProjectEmployeeMembership(db: D1Database, scope: IsolationScope): Promise<void> {
  assertTripleScope(scope);
  const row = await db.prepare(
    "SELECT p.id AS project_id,a.id AS employee_id FROM projects p JOIN manager_assignments ma ON ma.tenant_id=p.tenant_id AND ma.project_id=p.id JOIN agents a ON a.tenant_id=ma.tenant_id AND a.id=ma.employee_agent_id WHERE p.tenant_id=? AND p.id=? AND a.id=? AND p.status!='deleted' LIMIT 1"
  ).bind(scope.tenant_id, scope.project_id, scope.employee_id).first<{ project_id: string; employee_id: string }>();
  if (!row || row.project_id !== scope.project_id || row.employee_id !== scope.employee_id) {
    throw new IsolationViolation("project_employee_membership_denied", "The employee is not assigned to this project within the authenticated tenant.");
  }
}

export async function scopedFirst<T>(db: D1Database, table: string, sql: string, scope: IsolationScope, params: readonly (string | number | null)[] = []): Promise<T | null> {
  const built = scopedSql(table, sql, scope);
  return db.prepare(built.sql).bind(...params, ...built.params).first<T>();
}

export async function scopedAll<T>(db: D1Database, table: string, sql: string, scope: IsolationScope, params: readonly (string | number | null)[] = []): Promise<T[]> {
  const built = scopedSql(table, sql, scope);
  const result = await db.prepare(built.sql).bind(...params, ...built.params).all<T>();
  const rows = result.results || [];
  assertScopedRecords(rows as unknown as Record<string, unknown>[], scope);
  return rows;
}
