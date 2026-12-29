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
  projectId: string;
  idempotencyKey: string;
  jobType: string;
  requestedBy: string;
  payload: unknown;
  createdAt: string;
}

export interface TenantDispatchPolicy {
  maxParallelAgents: number;
  maxQueueDepth: number;
  dailyNeuronBudget: number;
}

export interface DispatchStore {
  getTenantQueueDepth(tenantId: string): Promise<number>;
  reserveTenantSlot(input: { tenantId: string; idempotencyKey: string; maxParallel: number; maxQueueDepth: number }): Promise<"reserved" | "duplicate" | "backpressure">;
  enqueue(job: ExecutiveDispatchJob): Promise<void>;
  releaseTenantSlot(tenantId: string, idempotencyKey: string): Promise<void>;
  getCircuitState(tenantId: string, integration: string): Promise<{ failures: number; openUntil: number } | null>;
  putCircuitState(tenantId: string, integration: string, state: { failures: number; openUntil: number }): Promise<void>;
  reserveDailyNeurons(tenantId: string, amount: number, dailyCap: number): Promise<boolean>;
}

export interface ExecutiveDispatchInput {
  verifiedTenantId: string;
  verifiedActorId: string;
  projectId: string;
  idempotencyKey: string;
  jobType: string;
  payload: unknown;
  estimatedNeurons: number;
  nowMs: number;
}

export type DispatchResult =
  | { status: "QUEUED"; tenantId: string; idempotencyKey: string }
  | { status: "DUPLICATE"; tenantId: string; idempotencyKey: string }
  | { status: "BACKPRESSURE"; retryAfterMs: number }
  | { status: "BUDGET_HOLD"; dailyNeuronBudget: number };

export const DEFAULT_TENANT_DISPATCH_POLICY: Readonly<TenantDispatchPolicy> = Object.freeze({
  maxParallelAgents: 20,
  maxQueueDepth: 100,
  dailyNeuronBudget: 8000,
});

export async function dispatchExecutiveTask(
  input: ExecutiveDispatchInput,
  store: DispatchStore,
  policy: TenantDispatchPolicy = DEFAULT_TENANT_DISPATCH_POLICY,
): Promise<DispatchResult> {
  if (!input.verifiedTenantId || !input.verifiedActorId || !input.projectId) throw new Error("VERIFIED_TENANT_SCOPE_REQUIRED");
  if (!/^[A-Za-z0-9:_-]{16,128}$/.test(input.idempotencyKey)) throw new Error("IDEMPOTENCY_KEY_INVALID");
  if (!Number.isInteger(policy.maxParallelAgents) || policy.maxParallelAgents < 1 || policy.maxParallelAgents > 20) throw new Error("MIGRATION_0020_PARALLELISM_BOUND");
  if (!Number.isInteger(input.estimatedNeurons) || input.estimatedNeurons < 0) throw new Error("NEURON_ESTIMATE_INVALID");

  const slot = await store.reserveTenantSlot({
    tenantId: input.verifiedTenantId,
    idempotencyKey: input.idempotencyKey,
    maxParallel: policy.maxParallelAgents,
    maxQueueDepth: policy.maxQueueDepth,
  });
  if (slot === "duplicate") return { status: "DUPLICATE", tenantId: input.verifiedTenantId, idempotencyKey: input.idempotencyKey };
  if (slot === "backpressure") return { status: "BACKPRESSURE", retryAfterMs: 1500 };

  const budgetReserved = await store.reserveDailyNeurons(input.verifiedTenantId, input.estimatedNeurons, policy.dailyNeuronBudget);
  if (!budgetReserved) {
    await store.releaseTenantSlot(input.verifiedTenantId, input.idempotencyKey);
    return { status: "BUDGET_HOLD", dailyNeuronBudget: policy.dailyNeuronBudget };
  }
  await store.enqueue({
    tenantId: input.verifiedTenantId,
    projectId: input.projectId,
    idempotencyKey: input.idempotencyKey,
    jobType: input.jobType,
    requestedBy: input.verifiedActorId,
    payload: input.payload,
    createdAt: new Date(input.nowMs).toISOString(),
  });
  return { status: "QUEUED", tenantId: input.verifiedTenantId, idempotencyKey: input.idempotencyKey };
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
  // Cooldown elapsed: allow one half-open probe; caller records success or another failure.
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

export function integrationFallback(state: IntegrationState): "LOCAL_DRAFT" | "DISABLED" {
  return state === "CONNECTED" || state === "PASS" ? "LOCAL_DRAFT" : "LOCAL_DRAFT";
}
