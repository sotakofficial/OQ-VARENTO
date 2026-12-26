export interface IsolationScope {
  tenant_id: string;
  project_id: string;
  employee_id: string;
}
export interface TenantTriple { tenantId: string; projectId: string; employeeAgentId: string; }

export class IsolationViolation extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "IsolationViolation";
  }
}

const ID = /^[A-Za-z0-9_-]{1,128}$/;
const MEMORY_TABLES = new Set(["employee_memories", "employee_memory_events"]);
const EMPLOYEE_TABLES = new Set(["agents", "manager_assignments", "agent_runs", "agent_jobs", "agent_job_events"]);
const PROJECT_TABLES = new Set(["projects", "project_workspaces", "project_environments", "project_repository_connections"]);
const ALLOWED_TRIPLE_KEY_TABLES = new Set([...MEMORY_TABLES, ...EMPLOYEE_TABLES, ...PROJECT_TABLES]);

export function assertTripleScope(scope: IsolationScope): IsolationScope {
  for (const [key, value] of Object.entries(scope)) {
    if (typeof value !== "string" || !ID.test(value)) {
      throw new IsolationViolation("scope_identifier_invalid", key + " must be a non-empty bounded identifier.");
    }
  }
  return scope;
}

export function assertScopedRecord<T extends Record<string, unknown>>(record: T, scope: IsolationScope): T {
  assertTripleScope(scope);
  if (record.tenant_id !== scope.tenant_id || record.project_id !== scope.project_id || (record.employee_agent_id ?? record.employee_id) !== scope.employee_id) {
    throw new IsolationViolation("cross_scope_record_rejected", "Record tenant, project and employee keys must all match the authenticated scope.");
  }
  return record;
}

export function assertScopedRecords<T extends Record<string, unknown>>(records: readonly T[], scope: IsolationScope): readonly T[] {
  for (const record of records) assertScopedRecord(record, scope);
  return records;
}

function scopePredicate(table: string): string {
  if (MEMORY_TABLES.has(table) || table === "manager_assignments") return "tenant_id=? AND project_id=? AND employee_agent_id=?";
  if (table === "agents") {
    return "agents.tenant_id=? AND agents.id=? AND EXISTS (SELECT 1 FROM manager_assignments scope_ma WHERE scope_ma.tenant_id=agents.tenant_id AND scope_ma.project_id=? AND scope_ma.employee_agent_id=agents.id AND scope_ma.status!='cancelled')";
  }
  if (table === "projects") {
    return "projects.tenant_id=? AND projects.id=? AND EXISTS (SELECT 1 FROM manager_assignments scope_ma WHERE scope_ma.tenant_id=projects.tenant_id AND scope_ma.project_id=projects.id AND scope_ma.employee_agent_id=? AND scope_ma.status!='cancelled')";
  }
  if (PROJECT_TABLES.has(table) && table !== "projects") {
    return table + ".tenant_id=? AND " + table + ".project_id=? AND EXISTS (SELECT 1 FROM manager_assignments scope_ma WHERE scope_ma.tenant_id=" + table + ".tenant_id AND scope_ma.project_id=" + table + ".project_id AND scope_ma.employee_agent_id=? AND scope_ma.status!='cancelled')";
  }
  if (table === "agent_runs") {
    return "agent_runs.tenant_id=? AND agent_runs.agent_id=? AND EXISTS (SELECT 1 FROM tasks scope_t JOIN manager_assignments scope_ma ON scope_ma.tenant_id=scope_t.tenant_id AND scope_ma.project_id=scope_t.project_id WHERE scope_t.id=agent_runs.task_id AND scope_t.tenant_id=agent_runs.tenant_id AND scope_t.project_id=? AND scope_ma.employee_agent_id=agent_runs.agent_id AND scope_ma.status!='cancelled')";
  }
  if (table === "agent_jobs") {
    return "agent_jobs.tenant_id=? AND EXISTS (SELECT 1 FROM tasks scope_t JOIN manager_assignments scope_ma ON scope_ma.tenant_id=scope_t.tenant_id AND scope_ma.project_id=scope_t.project_id WHERE scope_t.id=agent_jobs.task_id AND scope_t.tenant_id=agent_jobs.tenant_id AND scope_t.project_id=? AND scope_ma.employee_agent_id=?)";
  }
  if (table === "agent_job_events") {
    return "agent_job_events.tenant_id=? AND EXISTS (SELECT 1 FROM agent_jobs scope_j JOIN tasks scope_t ON scope_t.id=scope_j.task_id AND scope_t.tenant_id=scope_j.tenant_id JOIN manager_assignments scope_ma ON scope_ma.tenant_id=scope_t.tenant_id AND scope_ma.project_id=scope_t.project_id WHERE scope_j.id=agent_job_events.job_id AND scope_j.tenant_id=agent_job_events.tenant_id AND scope_t.project_id=? AND scope_ma.employee_agent_id=?)";
  }
  throw new IsolationViolation("scope_table_not_allowlisted", "The requested table is not an approved tenant/project/employee table.");
}

function scopeParameters(table: string, scope: IsolationScope): readonly string[] {
  if (MEMORY_TABLES.has(table) || table === "manager_assignments") return [scope.tenant_id, scope.project_id, scope.employee_id];
  if (table === "agents" || table === "agent_runs") return [scope.tenant_id, scope.employee_id, scope.project_id];
  if (table === "projects" || PROJECT_TABLES.has(table)) return [scope.tenant_id, scope.project_id, scope.employee_id];
  if (table === "agent_jobs" || table === "agent_job_events") return [scope.tenant_id, scope.project_id, scope.employee_id];
  return [];
}

export function scopedSql(table: string, sql: string, scope: IsolationScope): { sql: string; params: readonly string[] } {
  assertTripleScope(scope);
  if (!ALLOWED_TRIPLE_KEY_TABLES.has(table)) {
    throw new IsolationViolation("scope_table_not_allowlisted", "The requested table is not an approved memory, employee or project table.");
  }
  const normalized = sql.trim();
  const target = new RegExp("\\b(?:FROM|UPDATE)\\s+" + table + "\\b", "i");
  const alias = new RegExp("\\b(?:FROM|UPDATE)\\s+" + table + "\\s+(?!WHERE\\b|ORDER\\b|GROUP\\b|LIMIT\\b|RETURNING\\b|SET\\b)[A-Za-z_]", "i");
  if (!/^(SELECT|UPDATE)\\b/i.test(normalized) || !target.test(normalized) || alias.test(normalized)
      || /;|--|\\/\\*|\\b(?:JOIN|UNION|INTERSECT|EXCEPT|OR|WITH)\\b/i.test(normalized)) {
    throw new IsolationViolation("scope_sql_not_restricted", "Scoped SQL must be one SELECT or UPDATE of the named table without aliases, joins, unions, OR predicates or comments.");
  }
  const suffixAt = normalized.search(/\\b(ORDER\\s+BY|GROUP\\s+BY|LIMIT|RETURNING)\\b/i);
  const core = suffixAt < 0 ? normalized : normalized.slice(0, suffixAt).trimEnd();
  const suffix = suffixAt < 0 ? "" : " " + normalized.slice(suffixAt).trimStart();
  const whereMatch = /\\bWHERE\\b/i.exec(core);
  const predicate = scopePredicate(table);
  let scoped: string;
  if (whereMatch && whereMatch.index !== undefined) {
    const whereStart = whereMatch.index + whereMatch[0].length;
    const existing = core.slice(whereStart).trim();
    if (!existing) throw new IsolationViolation("scope_where_empty", "A WHERE clause must contain a predicate.");
    scoped = core.slice(0, whereMatch.index) + "WHERE (" + existing + ") AND (" + predicate + ")" + suffix;
  } else {
    scoped = core + " WHERE (" + predicate + ")" + suffix;
  }
  return { sql: scoped, params: scopeParameters(table, scope) };
}

function assertReturnedScope(table: string, record: Record<string, unknown>, scope: IsolationScope): void {
  if (record.tenant_id !== undefined && record.tenant_id !== scope.tenant_id) {
    throw new IsolationViolation("cross_tenant_result_rejected", "D1 returned a record outside the authenticated tenant.");
  }
  if (MEMORY_TABLES.has(table) || table === "manager_assignments") {
    if (record.project_id !== scope.project_id || record.employee_agent_id !== scope.employee_id) {
      throw new IsolationViolation("cross_employee_project_result_rejected", "D1 returned a memory or assignment outside the authenticated project/employee scope.");
    }
  } else if (table === "projects" && record.id !== scope.project_id) {
    throw new IsolationViolation("cross_project_result_rejected", "D1 returned a different project.");
  } else if (table === "agents" && record.id !== scope.employee_id) {
    throw new IsolationViolation("cross_employee_result_rejected", "D1 returned a different employee.");
  } else if (PROJECT_TABLES.has(table) && table !== "projects" && record.project_id !== scope.project_id) {
    throw new IsolationViolation("cross_project_result_rejected", "D1 returned a record for a different project.");
  } else if (table === "agent_runs" && record.agent_id !== scope.employee_id) {
    throw new IsolationViolation("cross_employee_result_rejected", "D1 returned a run for a different employee.");
  }
}

export async function assertProjectEmployeeMembership(db: D1Database, scope: IsolationScope): Promise<void> {
  assertTripleScope(scope);
  const row = await db.prepare(
    "SELECT p.id AS project_id,a.id AS employee_id FROM projects p JOIN manager_assignments ma ON ma.tenant_id=p.tenant_id AND ma.project_id=p.id JOIN agents a ON a.tenant_id=ma.tenant_id AND a.id=ma.employee_agent_id WHERE p.tenant_id=? AND p.id=? AND a.id=? AND ma.status!='cancelled' LIMIT 1"
  ).bind(scope.tenant_id, scope.project_id, scope.employee_id).first<{ project_id: string; employee_id: string }>();
  if (!row || row.project_id !== scope.project_id || row.employee_id !== scope.employee_id) {
    throw new IsolationViolation("project_employee_membership_denied", "The employee is not assigned to this project within the authenticated tenant.");
  }
}

export async function scopedFirst<T extends Record<string, unknown>>(db: D1Database, table: string, sql: string, scope: IsolationScope, params: readonly (string | number | null)[] = []): Promise<T | null> {
  const built = scopedSql(table, sql, scope);
  const row = await db.prepare(built.sql).bind(...params, ...built.params).first<T>();
  if (row) assertReturnedScope(table, row, scope);
  return row;
}

export async function scopedAll<T extends Record<string, unknown>>(db: D1Database, table: string, sql: string, scope: IsolationScope, params: readonly (string | number | null)[] = []): Promise<T[]> {
  const built = scopedSql(table, sql, scope);
  const result = await db.prepare(built.sql).bind(...params, ...built.params).all<T>();
  const rows = result.results || [];
  for (const row of rows) assertReturnedScope(table, row, scope);
  return rows;
}

export function assertTenantTriple(v: Partial<TenantTriple>): asserts v is TenantTriple {
  for (const [k, x] of Object.entries({ tenantId: v.tenantId, projectId: v.projectId, employeeAgentId: v.employeeAgentId })) {
    if (typeof x !== "string" || !x.trim() || x.length > 128) throw new IsolationViolation("scope_identifier_invalid", k + " must be a non-empty bounded identifier.");
  }
}

export async function assertProjectEmployeeScope(db: D1Database, s: TenantTriple): Promise<void> {
  assertTenantTriple(s);
  const row = await db.prepare(
    "SELECT p.id AS project_id,a.id AS employee_id FROM projects p JOIN manager_assignments ma ON ma.tenant_id=p.tenant_id AND ma.project_id=p.id JOIN agents a ON a.tenant_id=ma.tenant_id AND a.id=ma.employee_agent_id WHERE p.tenant_id=? AND p.id=? AND a.id=? AND ma.status!='cancelled' LIMIT 1"
  ).bind(s.tenantId, s.projectId, s.employeeAgentId).first<{ project_id: string; employee_id: string }>();
  if (!row || row.project_id !== s.projectId || row.employee_id !== s.employeeAgentId) {
    throw new IsolationViolation("project_employee_membership_denied", "The employee is not assigned to this project within the authenticated tenant.");
  }
}

export async function readEmployeeMemories(db: D1Database, s: TenantTriple, limit = 100): Promise<unknown[]> {
  await assertProjectEmployeeScope(db, s);
  const bounded = Math.max(1, Math.min(200, Math.trunc(limit)));
  const result = await db.prepare(
    "SELECT id,tenant_id,project_id,employee_agent_id,memory_tier,namespace_key,content_text,sensitivity,consent_state,expires_at,created_at,updated_at FROM employee_memories WHERE tenant_id=? AND project_id=? AND employee_agent_id=? AND consent_state='approved' AND (expires_at IS NULL OR expires_at>?) ORDER BY updated_at DESC LIMIT ?"
  ).bind(s.tenantId, s.projectId, s.employeeAgentId, new Date().toISOString(), bounded).all();
  return result.results || [];
}

export async function writeEmployeeMemory(db: D1Database, s: TenantTriple, input: { id: string; tier: "short_term" | "semantic" | "episodic"; namespace: string; content: string; sensitivity: "public" | "internal" | "confidential" | "restricted"; sourceType: string; actorUserId: string | null; expiresAt?: string | null }): Promise<void> {
  await assertProjectEmployeeScope(db, s);
  if (!input.id || input.content.length > 100_000 || !input.namespace || input.namespace.length > 256) throw new IsolationViolation("memory_input_invalid", "Memory input is invalid or exceeds its bounded size.");
  await db.prepare(
    "INSERT INTO employee_memories(id,tenant_id,project_id,employee_agent_id,memory_tier,namespace_key,content_text,sensitivity,source_type,consent_state,created_by,expires_at) VALUES(?,?,?,?,?,?,?,?,?,'approved',?,?)"
  ).bind(input.id, s.tenantId, s.projectId, s.employeeAgentId, input.tier, input.namespace, input.content, input.sensitivity, input.sourceType, input.actorUserId, input.expiresAt ?? null).run();
}

export async function assertMemoryEventScope(db: D1Database, s: TenantTriple, memoryId: string): Promise<void> {
  await assertProjectEmployeeScope(db, s);
  const row = await db.prepare(
    "SELECT id FROM employee_memories WHERE id=? AND tenant_id=? AND project_id=? AND employee_agent_id=?"
  ).bind(memoryId, s.tenantId, s.projectId, s.employeeAgentId).first();
  if (!row) throw new IsolationViolation("memory_event_scope_mismatch", "Memory event does not belong to the authenticated tenant/project/employee scope.");
}
