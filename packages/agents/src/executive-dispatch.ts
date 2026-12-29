export type ExecutiveDepartment =
  | "production_content"
  | "sales_marketing"
  | "projects_channels"
  | "partnerships"
  | "research_analysis"
  | "quality_governance";

export type IntegrationState = "HOLD" | "UNAVAILABLE" | "CONNECTED" | "PASS";

export interface ExecutiveDispatchJob {
  tenantId: string;
  taskId: string;
  idempotencyKey: string;
  jobType: string;
  requestedBy: string;
  estimatedNeurons: number;
  delegateEmployeeCode?: string;
  createdAt: string;
}

export interface TenantDispatchPolicy {
  maxParallelAgents: number;
  maxQueueDepth: number;
  dailyNeuronBudget: number;
}

export interface DispatchStore {
  getTenantQueueDepth(tenantId: string): Promise<number>;
  enqueue(job: ExecutiveDispatchJob, policy: TenantDispatchPolicy): Promise<"queued" | "duplicate" | "backpressure" | "budget_hold">;
  getCircuitState(tenantId: string, integration: string): Promise<{ failures: number; openUntil: number } | null>;
  putCircuitState(tenantId: string, integration: string, state: { failures: number; openUntil: number }): Promise<void>;
}

export interface ExecutiveDispatchInput {
  /** Set exclusively from the server-verified JWT principal, never from request JSON. */
  tenantId: string;
  /** Set exclusively from the server-verified JWT principal. */
  requestedBy: string;
  taskId: string;
  idempotencyKey: string;
  jobType: string;
  estimatedNeurons: number;
  delegateEmployeeCode?: string;
  nowMs: number;
}

export type DispatchResult =
  | { status: "QUEUED"; tenantId: string; taskId: string; idempotencyKey: string }
  | { status: "DUPLICATE"; tenantId: string; taskId: string; idempotencyKey: string }
  | { status: "BACKPRESSURE"; retryAfterMs: number }
  | { status: "BUDGET_HOLD"; dailyNeuronBudget: number };

export const DEFAULT_TENANT_DISPATCH_POLICY: Readonly<TenantDispatchPolicy> = Object.freeze({
  maxParallelAgents: 3,
  maxQueueDepth: 100,
  dailyNeuronBudget: 8000,
});

export async function dispatchExecutiveTask(
  input: ExecutiveDispatchInput,
  store: DispatchStore,
  policy: TenantDispatchPolicy = DEFAULT_TENANT_DISPATCH_POLICY,
): Promise<DispatchResult> {
  if (!input.tenantId || !input.requestedBy || !input.taskId) throw new Error("VERIFIED_TENANT_ACTOR_AND_TASK_REQUIRED");
  if (!/^[A-Za-z0-9:_-]{16,128}$/.test(input.idempotencyKey)) throw new Error("IDEMPOTENCY_KEY_INVALID");
  if (!/^[A-Za-z0-9:_-]{1,80}$/.test(input.jobType)) throw new Error("JOB_TYPE_INVALID");
  if (!Number.isInteger(policy.maxParallelAgents) || policy.maxParallelAgents < 1 || policy.maxParallelAgents > 20) throw new Error("MIGRATION_0020_PARALLELISM_BOUND");
  if (!Number.isInteger(policy.maxQueueDepth) || policy.maxQueueDepth < 1 || policy.maxQueueDepth > 1000) throw new Error("QUEUE_DEPTH_POLICY_INVALID");
  if (policy.dailyNeuronBudget !== 8000) throw new Error("DAILY_NEURON_CAP_MUST_REMAIN_8000");
  if (!Number.isInteger(input.estimatedNeurons) || input.estimatedNeurons < 0 || input.estimatedNeurons > 8000) throw new Error("NEURON_ESTIMATE_INVALID");

  const result = await store.enqueue({
    tenantId: input.tenantId,
    taskId: input.taskId,
    idempotencyKey: input.idempotencyKey,
    jobType: input.jobType,
    requestedBy: input.requestedBy,
    estimatedNeurons: input.estimatedNeurons,
    ...(input.delegateEmployeeCode ? { delegateEmployeeCode: input.delegateEmployeeCode } : {}),
    createdAt: new Date(input.nowMs).toISOString(),
  }, policy);
  if (result === "duplicate") return { status: "DUPLICATE", tenantId: input.tenantId, taskId: input.taskId, idempotencyKey: input.idempotencyKey };
  if (result === "backpressure") return { status: "BACKPRESSURE", retryAfterMs: 1500 };
  if (result === "budget_hold") return { status: "BUDGET_HOLD", dailyNeuronBudget: policy.dailyNeuronBudget };
  return { status: "QUEUED", tenantId: input.tenantId, taskId: input.taskId, idempotencyKey: input.idempotencyKey };
}

export type CircuitDecision = "ALLOW" | "DEGRADED" | "HOLD";
export async function integrationCircuitDecision(
  store: DispatchStore,
  tenantId: string,
  integration: string,
  nowMs: number,
  failureThreshold = 3,
  cooldownMs = 30_000,
): Promise<CircuitDecision> {
  const state = await store.getCircuitState(tenantId, integration);
  if (!state) return "ALLOW";
  if (state.openUntil > nowMs) return "DEGRADED";
  return "ALLOW";
}

export async function recordIntegrationFailure(
  store: DispatchStore, tenantId: string, integration: string, nowMs: number,
  failureThreshold = 3, cooldownMs = 30_000,
): Promise<void> {
  const previous = await store.getCircuitState(tenantId, integration);
  const failures = (previous?.failures ?? 0) + 1;
  await store.putCircuitState(tenantId, integration, {
    failures,
    openUntil: failures >= failureThreshold ? nowMs + cooldownMs : 0,
  });
}

export async function recordIntegrationSuccess(store: DispatchStore, tenantId: string, integration: string): Promise<void> {
  await store.putCircuitState(tenantId, integration, { failures: 0, openUntil: 0 });
}

export const UNVERIFIED_INTEGRATION_STATES: Readonly<Record<string, IntegrationState>> = Object.freeze({
  tts: "UNAVAILABLE",
  quran_hadith_references: "UNAVAILABLE",
  external_oauth: "UNAVAILABLE",
  automatic_publication: "HOLD",
  direct_monetization: "HOLD",
});

export function integrationFallback(_state: IntegrationState): "LOCAL_DRAFT" | "DISABLED" {
  return "LOCAL_DRAFT";
}
