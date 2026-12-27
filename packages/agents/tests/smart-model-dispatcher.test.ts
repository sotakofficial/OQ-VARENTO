import { describe, expect, it } from "vitest";
import { CapabilityRegistry, MODEL_CAPABILITY_MATRIX } from "../src/capability-registry.js";
import { createLocalSimulationAdapter, createProviderAdapter, type ModelCapability, type ProviderAdapter } from "../src/provider-adapters.js";
import { SmartModelDispatcher, SmartModelDispatchError } from "../src/smart-model-dispatcher.js";

const scope = { tenant_id: "tenant-a", project_id: "project-a", employee_agent_id: "employee-a" };
const allCapabilities: readonly ModelCapability[] = ["text_generation", "vision", "image_generation", "audio", "video"];

function liveAdapter(id: string, options: { paid?: boolean; capabilities?: readonly ModelCapability[] } = {}): ProviderAdapter {
  return createProviderAdapter({
    id,
    provider: "test-provider",
    modelId: id + "-model",
    paid: options.paid ?? false,
    capabilities: options.capabilities ?? allCapabilities,
    credentialsConfigured: true,
    connectionVerified: true,
    invoke: async (request) => `live:${request.capability}`
  });
}

describe("P1-4 Smart Model Router", () => {
  it("publishes the five-capability matrix", () => {
    expect(MODEL_CAPABILITY_MATRIX.map((item) => item.id)).toEqual(allCapabilities);
    const matrix = new CapabilityRegistry().matrix([createLocalSimulationAdapter()]);
    expect(matrix).toHaveLength(5);
    expect(matrix.every((row) => row.providers[0]?.state === "sandbox_mock")).toBe(true);
  });

  it("marks a verified credential-backed adapter connected", () => {
    const adapter = liveAdapter("live-a");
    expect(adapter.connectionState).toBe("connected");
  });

  it("marks absent credentials as missing_credential and refuses invocation", async () => {
    const adapter = createProviderAdapter({
      id: "missing", provider: "remote", modelId: "remote-model", paid: false,
      capabilities: ["text_generation"], credentialsConfigured: false, connectionVerified: false,
      invoke: async () => "must-not-run"
    });
    expect(adapter.connectionState).toBe("missing_credential");
    await expect(adapter.invoke({ capability: "text_generation", prompt: "hello", scope })).rejects.toThrow("CREDENTIAL_MISSING");
  });

  it("does not label an unverified connection as connected", () => {
    const adapter = createProviderAdapter({
      id: "unverified", provider: "remote", modelId: "remote-model", paid: false,
      capabilities: ["text_generation"], credentialsConfigured: true, connectionVerified: false,
      invoke: async () => "must-not-run"
    });
    expect(adapter.connectionState).toBe("missing_credential");
    expect(adapter.unavailableReason).toBe("CONNECTION_NOT_VERIFIED");
  });

  it("uses a connected free provider before any paid provider", async () => {
    const router = new SmartModelDispatcher([liveAdapter("paid", { paid: true }), liveAdapter("free")]);
    const result = await router.dispatch({ capability: "text_generation", prompt: "hello", scope }, {
      billingKillLock: false, allowPaidModels: true, ownerApproval: true, financialApproval: true,
      approvedPaidModelIds: ["paid-model"]
    });
    expect(result.provider_id).toBe("test-provider");
    expect(result.model_id).toBe("free-model");
    expect(result.selectionReason).toBe("CONNECTED_FREE_PROVIDER");
  });

  it("never upgrades to paid when no explicit policy and approvals exist", async () => {
    const router = new SmartModelDispatcher([liveAdapter("paid-only", { paid: true })]);
    await expect(router.dispatch({ capability: "text_generation", prompt: "hello", scope }))
      .rejects.toThrow("PAID_PROVIDER_REQUIRES_EXPLICIT_APPROVAL");
  });

  it("requires all paid gates and a model-specific approval", async () => {
    const router = new SmartModelDispatcher([liveAdapter("paid-only", { paid: true })]);
    const request = { capability: "text_generation" as const, prompt: "hello", scope };
    await expect(router.dispatch(request, {
      billingKillLock: false, allowPaidModels: true, ownerApproval: true, financialApproval: true
    })).rejects.toThrow("PAID_PROVIDER_REQUIRES_EXPLICIT_APPROVAL");
    const result = await router.dispatch(request, {
      billingKillLock: false, allowPaidModels: true, ownerApproval: true, financialApproval: true,
      approvedPaidModelIds: ["paid-only-model"]
    });
    expect(result.selectionReason).toBe("EXPLICITLY_APPROVED_PAID_PROVIDER");
    expect(result.fallbackUsed).toBe(false);
  });

  it("falls back only to an explicitly ordered connected free adapter", async () => {
    const router = new SmartModelDispatcher([liveAdapter("primary", { capabilities: ["vision"] }), liveAdapter("backup")]);
    const result = await router.dispatch({ capability: "text_generation", prompt: "hello", scope }, {
      preferredAdapterIds: ["primary"], fallbackAdapterIds: ["backup"]
    });
    expect(result.model_id).toBe("backup-model");
    expect(result.fallbackUsed).toBe(true);
  });

  it("runs integrated local simulation with an explicit sandbox marker", async () => {
    const router = new SmartModelDispatcher([createLocalSimulationAdapter()]);
    const result = await router.dispatch({ capability: "video", prompt: "describe a clip", scope }, {
      allowSandboxSimulation: true
    });
    expect(result.connection_state).toBe("sandbox_mock");
    expect(result.execution_mode).toBe("local_simulation");
    expect(result.selectionReason).toBe("LOCAL_SIMULATION");
    expect(result.output).toContain("no external provider connected");
  });

  it("does not run sandbox simulation unless policy enables it", async () => {
    const router = new SmartModelDispatcher([createLocalSimulationAdapter()]);
    await expect(router.dispatch({ capability: "audio", prompt: "transcribe", scope }))
      .rejects.toThrow("NO_ELIGIBLE_PROVIDER_OR_SIMULATION");
  });

  it("enforces tenant, project and employee scope on every dispatch", async () => {
    const router = new SmartModelDispatcher([createLocalSimulationAdapter()]);
    await expect(router.dispatch({
      capability: "text_generation", prompt: "hello",
      scope: { tenant_id: "tenant-a", project_id: "", employee_agent_id: "employee-a" }
    }, { allowSandboxSimulation: true })).rejects.toThrow("TRIPLE_SCOPE_REQUIRED");
  });

  it("rejects adapters that do not support the requested capability", async () => {
    const router = new SmartModelDispatcher([liveAdapter("vision-only", { capabilities: ["vision"] })]);
    await expect(router.dispatch({ capability: "video", prompt: "hello", scope }))
      .rejects.toThrow("CAPABILITY_UNAVAILABLE");
  });

  it("does not select a paid adapter as a sandbox fallback", async () => {
    const paidSandbox = createProviderAdapter({
      id: "paid-sandbox", provider: "remote", modelId: "paid-sandbox-model", paid: true,
      capabilities: ["text_generation"], credentialsConfigured: true, connectionVerified: true,
      invoke: async () => "must-not-run-without-paid-approval"
    });
    const router = new SmartModelDispatcher([paidSandbox]);
    await expect(router.dispatch({ capability: "text_generation", prompt: "hello", scope }, {
      allowSandboxSimulation: true
    })).rejects.toThrow("PAID_PROVIDER_REQUIRES_EXPLICIT_APPROVAL");
  });
});
