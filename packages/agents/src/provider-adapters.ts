export type ProviderConnectionState = "connected" | "sandbox_mock" | "missing_credential";
export type ModelCapability = "text_generation" | "vision" | "image_generation" | "audio" | "video";

export interface RouterScope {
  tenant_id: string;
  project_id: string;
  employee_agent_id: string;
}

export interface ProviderInvocation {
  capability: ModelCapability;
  prompt: string;
  scope: RouterScope;
  inputRef?: string;
}

export interface ProviderResult {
  provider_id: string;
  model_id: string;
  capability: ModelCapability;
  connection_state: ProviderConnectionState;
  execution_mode: "live_provider" | "local_simulation";
  output: string;
  scope: RouterScope;
}

export interface ProviderAdapter {
  readonly id: string;
  readonly provider: string;
  readonly modelId: string;
  readonly paid: boolean;
  readonly capabilities: readonly ModelCapability[];
  readonly connectionState: ProviderConnectionState;
  readonly unavailableReason?: "CREDENTIAL_MISSING" | "CONNECTION_NOT_VERIFIED";
  invoke(request: ProviderInvocation): Promise<ProviderResult>;
}

export interface ProviderAdapterConfig {
  id: string;
  provider: string;
  modelId: string;
  paid: boolean;
  capabilities: readonly ModelCapability[];
  credentialsConfigured: boolean;
  connectionVerified: boolean;
  invoke?: (request: ProviderInvocation) => Promise<string>;
}

export class ProviderAdapterError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "ProviderAdapterError";
  }
}

export function assertRouterScope(scope: RouterScope): void {
  const fields: Array<keyof RouterScope> = ["tenant_id", "project_id", "employee_agent_id"];
  for (const field of fields) {
    const value = scope?.[field];
    if (typeof value !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(value)) {
      throw new ProviderAdapterError("TRIPLE_SCOPE_REQUIRED");
    }
  }
}

/**
 * Builds an adapter from caller-supplied configuration. `connectionVerified` is an
 * attestation from the integration layer, not a network probe performed here.
 * Supplying an invoke callback does not by itself prove that a remote provider is
 * reachable; sandbox/mock integrations must use createLocalSimulationAdapter so
 * results remain explicitly marked as local_simulation / sandbox_mock.
 */
export function createProviderAdapter(config: ProviderAdapterConfig): ProviderAdapter {
  if (!config.id.trim() || !config.provider.trim() || !config.modelId.trim() || config.capabilities.length === 0) {
    throw new ProviderAdapterError("INVALID_PROVIDER_ADAPTER_CONFIG");
  }
  const connectionState: ProviderConnectionState = !config.credentialsConfigured || !config.connectionVerified || !config.invoke
    ? "missing_credential"
    : "connected";
  const unavailableReason = !config.credentialsConfigured
    ? "CREDENTIAL_MISSING" as const
    : connectionState !== "connected"
      ? "CONNECTION_NOT_VERIFIED" as const
      : undefined;
  return Object.freeze({
    id: config.id,
    provider: config.provider,
    modelId: config.modelId,
    paid: config.paid,
    capabilities: Object.freeze([...new Set(config.capabilities)]),
    connectionState,
    ...(unavailableReason ? { unavailableReason } : {}),
    async invoke(request: ProviderInvocation): Promise<ProviderResult> {
      assertRouterScope(request.scope);
      if (!this.capabilities.includes(request.capability)) throw new ProviderAdapterError("CAPABILITY_NOT_SUPPORTED");
      if (this.connectionState !== "connected" || !config.invoke) {
        throw new ProviderAdapterError(this.unavailableReason ?? "PROVIDER_NOT_CONNECTED");
      }
      const output = await config.invoke(request);
      return {
        provider_id: this.provider,
        model_id: this.modelId,
        capability: request.capability,
        connection_state: "connected",
        execution_mode: "live_provider",
        output,
        scope: { ...request.scope }
      };
    }
  });
}

export function createLocalSimulationAdapter(
  id = "local-simulation",
  capabilities: readonly ModelCapability[] = ["text_generation", "vision", "image_generation", "audio", "video"]
): ProviderAdapter {
  return Object.freeze({
    id,
    provider: "local",
    modelId: "local-simulation-v1",
    paid: false,
    capabilities: Object.freeze([...new Set(capabilities)]),
    connectionState: "sandbox_mock" as const,
    async invoke(request: ProviderInvocation): Promise<ProviderResult> {
      assertRouterScope(request.scope);
      if (!this.capabilities.includes(request.capability)) throw new ProviderAdapterError("CAPABILITY_NOT_SUPPORTED");
      return {
        provider_id: "local",
        model_id: "local-simulation-v1",
        capability: request.capability,
        connection_state: "sandbox_mock",
        execution_mode: "local_simulation",
        output: `[LOCAL SIMULATION — no external provider connected] ${request.capability}: ${request.prompt.slice(0, 240)}`,
        scope: { ...request.scope }
      };
    }
  });
}
