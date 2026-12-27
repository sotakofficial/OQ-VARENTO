import type { ModelCapability, ProviderAdapter, ProviderConnectionState } from "./provider-adapters.js";

export interface CapabilityDefinition {
  id: ModelCapability;
  label: string;
  description: string;
}

export const MODEL_CAPABILITY_MATRIX: readonly CapabilityDefinition[] = Object.freeze([
  { id: "text_generation", label: "Text generation", description: "Text, reasoning, drafting and structured responses." },
  { id: "vision", label: "Vision", description: "Image understanding, visual inspection and extraction." },
  { id: "image_generation", label: "Image generation", description: "Generate or edit still images." },
  { id: "audio", label: "Audio", description: "Speech recognition, synthesis and audio understanding." },
  { id: "video", label: "Video", description: "Video understanding, generation and transformation." }
]);

export interface CapabilityProviderStatus {
  adapterId: string;
  provider: string;
  modelId: string;
  paid: boolean;
  state: ProviderConnectionState;
  unavailableReason?: string;
}

export interface CapabilityMatrixRow extends CapabilityDefinition {
  providers: readonly CapabilityProviderStatus[];
}

export class CapabilityRegistry {
  private readonly definitions = new Map(MODEL_CAPABILITY_MATRIX.map((item) => [item.id, item]));

  list(): readonly CapabilityDefinition[] {
    return MODEL_CAPABILITY_MATRIX;
  }

  supports(capability: ModelCapability, adapter: ProviderAdapter): boolean {
    return this.definitions.has(capability) && adapter.capabilities.includes(capability);
  }

  matrix(adapters: readonly ProviderAdapter[]): readonly CapabilityMatrixRow[] {
    return MODEL_CAPABILITY_MATRIX.map((definition) => ({
      ...definition,
      providers: adapters
        .filter((adapter) => this.supports(definition.id, adapter))
        .map((adapter) => ({
          adapterId: adapter.id,
          provider: adapter.provider,
          modelId: adapter.modelId,
          paid: adapter.paid,
          state: adapter.connectionState,
          ...(adapter.unavailableReason ? { unavailableReason: adapter.unavailableReason } : {})
        }))
    }));
  }
}
