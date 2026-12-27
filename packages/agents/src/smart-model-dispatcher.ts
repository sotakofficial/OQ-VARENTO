import { CapabilityRegistry } from "./capability-registry.js";
import {
  assertRouterScope,
  ProviderAdapterError,
  type ModelCapability,
  type ProviderAdapter,
  type ProviderResult,
  type RouterScope
} from "./provider-adapters.js";

export interface ModelRoutingPolicy {
  /** Optional deterministic order. No random provider selection is performed. */
  preferredAdapterIds?: readonly string[];
  fallbackAdapterIds?: readonly string[];
  allowSandboxSimulation?: boolean;
  billingKillLock?: boolean;
  allowPaidModels?: boolean;
  ownerApproval?: boolean;
  financialApproval?: boolean;
  approvedPaidModelIds?: readonly string[];
}

export interface ModelDispatchRequest {
  capability: ModelCapability;
  prompt: string;
  scope: RouterScope;
  inputRef?: string;
}

export interface ModelDispatchResult extends ProviderResult {
  fallbackUsed: boolean;
  selectionReason: "CONNECTED_FREE_PROVIDER" | "EXPLICITLY_APPROVED_PAID_PROVIDER" | "LOCAL_SIMULATION";
}

export class SmartModelDispatchError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "SmartModelDispatchError";
  }
}

function uniqueInOrder(values: readonly string[]): string[] {
  return [...new Set(values)];
}

export class SmartModelDispatcher {
  private readonly registry = new CapabilityRegistry();

  constructor(private readonly adapters: readonly ProviderAdapter[]) {
    const ids = this.adapters.map((adapter) => adapter.id);
    if (new Set(ids).size !== ids.length) throw new SmartModelDispatchError("DUPLICATE_PROVIDER_ADAPTER_ID");
  }

  capabilityMatrix() {
    return this.registry.matrix(this.adapters);
  }

  async dispatch(request: ModelDispatchRequest, policy: ModelRoutingPolicy = {}): Promise<ModelDispatchResult> {
    assertRouterScope(request.scope);
    if (!request.prompt.trim() || request.prompt.length > 20000) throw new SmartModelDispatchError("INVALID_MODEL_PROMPT");

    const preferred = uniqueInOrder([...(policy.preferredAdapterIds ?? []), ...this.adapters.map((item) => item.id)]);
    const fallback = uniqueInOrder(policy.fallbackAdapterIds ?? []);
    const orderedIds = uniqueInOrder([...preferred, ...fallback]);
    const byId = new Map(this.adapters.map((adapter) => [adapter.id, adapter]));
    const eligible = orderedIds
      .map((id) => byId.get(id))
      .filter((adapter): adapter is ProviderAdapter => !!adapter && this.registry.supports(request.capability, adapter));

    const paidAllowed = policy.billingKillLock === false
      && policy.allowPaidModels === true
      && policy.ownerApproval === true
      && policy.financialApproval === true;
    const approvedPaid = new Set(policy.approvedPaidModelIds ?? []);
    const freeConnected = eligible.filter((adapter) => !adapter.paid && adapter.connectionState === "connected");
    const approvedPaidConnected = paidAllowed
      ? eligible.filter((adapter) => adapter.paid && adapter.connectionState === "connected" && approvedPaid.has(adapter.modelId))
      : [];
    const sandbox = policy.allowSandboxSimulation === true
      ? eligible.filter((adapter) => !adapter.paid && adapter.connectionState === "sandbox_mock")
      : [];

    const selected = freeConnected[0] ?? approvedPaidConnected[0] ?? sandbox[0];
    if (!selected) {
      const hasCapability = this.adapters.some((adapter) => this.registry.supports(request.capability, adapter));
      if (!hasCapability) throw new SmartModelDispatchError("CAPABILITY_UNAVAILABLE");
      if (this.adapters.some((adapter) => adapter.paid && this.registry.supports(request.capability, adapter))) {
        throw new SmartModelDispatchError("PAID_PROVIDER_REQUIRES_EXPLICIT_APPROVAL");
      }
      if (this.adapters.some((adapter) => adapter.connectionState === "missing_credential" && this.registry.supports(request.capability, adapter))) {
        throw new SmartModelDispatchError("PROVIDER_CREDENTIAL_MISSING_OR_CONNECTION_UNVERIFIED");
      }
      throw new SmartModelDispatchError("NO_ELIGIBLE_PROVIDER_OR_SIMULATION");
    }

    const result = await selected.invoke({
      capability: request.capability,
      prompt: request.prompt,
      scope: { ...request.scope },
      ...(request.inputRef ? { inputRef: request.inputRef } : {})
    });
    const selectionReason = selected.connectionState === "sandbox_mock"
      ? "LOCAL_SIMULATION" as const
      : selected.paid
        ? "EXPLICITLY_APPROVED_PAID_PROVIDER" as const
        : "CONNECTED_FREE_PROVIDER" as const;
    return {
      ...result,
      fallbackUsed: selected.id !== (policy.preferredAdapterIds?.[0] ?? eligible[0]?.id),
      selectionReason
    };
  }
}

export { ProviderAdapterError };
