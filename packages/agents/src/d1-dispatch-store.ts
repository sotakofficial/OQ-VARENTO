import type { DispatchStore, ExecutiveDispatchJob, TenantDispatchPolicy } from "./executive-dispatch";

type ExistingJob = { id: string; idempotency_key: string | null; status: string };
type RuntimeControl = { kill_switch_enabled: number; max_parallel_agents: number };

interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ meta?: { changes?: number } }>;
}
interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
}

function changed(result: { meta?: { changes?: number } }): number {
  return Number(result.meta?.changes ?? 0);
}

function classifyWriteError(error: unknown): "backpressure" | "budget_hold" | null {
  const message = String(error instanceof Error ? error.message : error).toLowerCase();
  if (message.includes("dispatch_backpressure")) return "backpressure";
  if (message.includes("dispatch_budget_hold")) return "budget_hold";
  return null;
}

/**
 * D1-backed durable dispatch store. A single INSERT/UPDATE statement is the
 * reservation boundary; migration 0034 triggers reserve the daily neuron budget
 * in the same SQLite statement and reject queue/budget races atomically. Only
 * idempotency-marked project AI dispatch rows are counted or charged; other
 * agent_jobs remain outside these dispatch-specific ceilings.
 */
export class D1DispatchStore implements DispatchStore {
  constructor(private readonly db: D1DatabaseLike) {}

  async getTenantQueueDepth(tenantId: string): Promise<number> {
    const row = await this.db.prepare(
      "SELECT COUNT(*) AS depth FROM agent_jobs WHERE tenant_id=? AND idempotency_key IS NOT NULL AND status IN ('queued','scheduled','running')",
    ).bind(tenantId).first<{ depth: number }>();
    return Number(row?.depth ?? 0);
  }

  async enqueue(job: ExecutiveDispatchJob, policy: TenantDispatchPolicy): Promise<"queued" | "duplicate" | "backpressure" | "budget_hold"> {
    const controls = await this.db.prepare(
      "SELECT kill_switch_enabled,max_parallel_agents FROM agent_runtime_controls WHERE tenant_id=?",
    ).bind(job.tenantId).first<RuntimeControl>();
    if (!controls || Number(controls.kill_switch_enabled) !== 0 ||
        !Number.isInteger(Number(controls.max_parallel_agents)) ||
        Number(controls.max_parallel_agents) < 1 || Number(controls.max_parallel_agents) > 20 ||
        Number(controls.max_parallel_agents) !== policy.maxParallelAgents) {
      throw new Error("DISPATCH_RUNTIME_CONTROL_HOLD");
    }

    const task = await this.db.prepare(
      "SELECT id FROM tasks WHERE id=? AND tenant_id=?",
    ).bind(job.taskId, job.tenantId).first<{ id: string }>();
    if (!task) throw new Error("DISPATCH_TASK_TENANT_SCOPE_MISMATCH");

    const existing = await this.db.prepare(
      "SELECT id,idempotency_key,status FROM agent_jobs WHERE tenant_id=? AND task_id=? LIMIT 1",
    ).bind(job.tenantId, job.taskId).first<ExistingJob>();
    const budgetDate = job.createdAt.slice(0, 10);
    const values = [
      job.idempotencyKey, job.jobType, job.estimatedNeurons, budgetDate,
      policy.maxQueueDepth, job.delegateEmployeeCode ?? null, job.createdAt,
    ] as const;

    try {
      if (existing) {
        if (existing.idempotency_key !== null || !["queued", "scheduled"].includes(existing.status)) return "duplicate";
        const updated = await this.db.prepare(
          "UPDATE agent_jobs SET idempotency_key=?,job_type=?,estimated_neurons=?,dispatch_budget_date=?,dispatch_queue_limit=?,delegate_employee_code=?,updated_at=? WHERE id=? AND tenant_id=? AND idempotency_key IS NULL AND status IN ('queued','scheduled')",
        ).bind(...values, existing.id, job.tenantId).run();
        if (changed(updated) === 1) return "queued";
        const raced = await this.db.prepare(
          "SELECT idempotency_key FROM agent_jobs WHERE tenant_id=? AND task_id=? LIMIT 1",
        ).bind(job.tenantId, job.taskId).first<{ idempotency_key: string | null }>();
        return raced?.idempotency_key !== null && raced?.idempotency_key !== undefined ? "duplicate" : "backpressure";
      }

      const inserted = await this.db.prepare(
        "INSERT INTO agent_jobs(id,tenant_id,task_id,status,priority,created_by,idempotency_key,job_type,estimated_neurons,dispatch_budget_date,dispatch_queue_limit,delegate_employee_code,created_at,updated_at) VALUES(?,?,?,'queued',3,?,?,?,?,?,?,?,?,?)",
      ).bind(
        crypto.randomUUID(), job.tenantId, job.taskId, job.requestedBy,
        ...values, job.createdAt,
      ).run();
      if (changed(inserted) === 1) return "queued";
      return "backpressure";
    } catch (error) {
      const classified = classifyWriteError(error);
      if (classified) return classified;
      const raced = await this.db.prepare(
        "SELECT id FROM agent_jobs WHERE tenant_id=? AND (task_id=? OR idempotency_key=?) LIMIT 1",
      ).bind(job.tenantId, job.taskId, job.idempotencyKey).first<{ id: string }>();
      if (raced) return "duplicate";
      throw error;
    }
  }

  async getCircuitState(tenantId: string, integration: string): Promise<{ failures: number; openUntil: number } | null> {
    const row = await this.db.prepare(
      "SELECT failures,open_until_ms FROM tenant_dispatch_circuit_states WHERE tenant_id=? AND integration=?",
    ).bind(tenantId, integration).first<{ failures: number; open_until_ms: number }>();
    return row ? { failures: Number(row.failures), openUntil: Number(row.open_until_ms) } : null;
  }

  async putCircuitState(tenantId: string, integration: string, state: { failures: number; openUntil: number }): Promise<void> {
    await this.db.prepare(
      "INSERT INTO tenant_dispatch_circuit_states(tenant_id,integration,failures,open_until_ms,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(tenant_id,integration) DO UPDATE SET failures=excluded.failures,open_until_ms=excluded.open_until_ms,updated_at=excluded.updated_at",
    ).bind(tenantId, integration, state.failures, state.openUntil, new Date().toISOString()).run();
  }
}
