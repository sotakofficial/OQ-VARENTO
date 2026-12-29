import { UNVERIFIED_INTEGRATION_STATES, type IntegrationState } from "./executive-dispatch";

export type LocalAdapterDomain = "channel" | "partnership" | "offer" | "design" | "pwa";
export interface LocalDraft {
  tenantId: string;
  projectId: string;
  domain: LocalAdapterDomain;
  title: string;
  content: string;
  state: "LOCAL_DRAFT" | "LOCAL_PREVIEW" | "HOLD";
  createdAt: string;
}
export interface LocalDraftStore { save(draft: LocalDraft): Promise<void>; }
export interface LocalRoleAdapter {
  domain: LocalAdapterDomain;
  integration: string | null;
  prepare(input: { tenantId: string; projectId: string; title: string; content: string; nowMs: number }): Promise<LocalDraft>;
}
export function createLocalDraftAdapter(domain: LocalAdapterDomain, integration: string | null, store: LocalDraftStore): LocalRoleAdapter {
  return {
    domain, integration,
    async prepare(input) {
      if (!input.tenantId || !input.projectId || !input.title.trim()) throw new Error("LOCAL_DRAFT_SCOPE_REQUIRED");
      const state: LocalDraft["state"] = integration && UNVERIFIED_INTEGRATION_STATES[integration] ? "HOLD" : "LOCAL_PREVIEW";
      const draft: LocalDraft = { tenantId: input.tenantId, projectId: input.projectId, domain, title: input.title, content: input.content, state, createdAt: new Date(input.nowMs).toISOString() };
      await store.save(draft);
      return draft;
    },
  };
}
export const LOCAL_ADAPTER_INTEGRATION_MATRIX: Readonly<Record<string, IntegrationState>> = Object.freeze({
  ...UNVERIFIED_INTEGRATION_STATES,
});
