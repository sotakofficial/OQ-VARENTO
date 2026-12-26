import { describe, expect, it } from "vitest";
import {
  isValidIdempotencyKey,
  parseCreateConversationRequest,
  parseCreateMessageRequest,
  parseCreateToolConnectionRequest,
} from "../src/contracts/api-v1";

describe("versioned API contracts", () => {
  it("accepts a conversation request without client-selected tenant scope", () => {
    expect(parseCreateConversationRequest({ directorKind: "personal", title: "محادثة" }).ok).toBe(true);
  });

  it("rejects client attempts to override tenant scope", () => {
    expect(parseCreateConversationRequest({ directorKind: "personal", tenantId: "other-tenant" }))
      .toEqual({ ok: false, error: "tenant_scope_must_come_from_session" });
    expect(parseCreateMessageRequest({ content: "hello", mode: "conversation", tenant_id: "t2" }).ok).toBe(false);
  });

  it("keeps conversation and execution modes explicit", () => {
    expect(parseCreateMessageRequest({ content: "نناقش الفكرة", mode: "conversation", locale: "ar-EG" }).ok).toBe(true);
    expect(parseCreateMessageRequest({ content: "ابدأ التنفيذ", mode: "execute" }).ok).toBe(true);
    expect(parseCreateMessageRequest({ content: "hello", mode: "auto" }).ok).toBe(false);
  });

  it("bounds message payloads and attachment references", () => {
    expect(parseCreateMessageRequest({ content: " ", mode: "conversation" }).ok).toBe(false);
    expect(parseCreateMessageRequest({ content: "x".repeat(16001), mode: "conversation" }).ok).toBe(false);
    expect(parseCreateMessageRequest({ content: "ok", mode: "conversation", attachmentRefs: Array(11).fill("a") }).ok).toBe(false);
  });

  it("validates connection scopes and never accepts secret material as a field", () => {
    expect(parseCreateToolConnectionRequest({ providerKey: "github", scope: "tenant" }).ok).toBe(true);
    expect(parseCreateToolConnectionRequest({ providerKey: "github", scope: "global" }).ok).toBe(false);
    expect(parseCreateToolConnectionRequest({ providerKey: "github", scope: "tenant", apiKey: "do-not-accept" }).ok).toBe(false);
  });

  it("requires opaque bounded idempotency keys", () => {
    expect(isValidIdempotencyKey("request-0123456789")).toBe(true);
    expect(isValidIdempotencyKey("short")).toBe(false);
    expect(isValidIdempotencyKey("bad key with spaces")).toBe(false);
  });
});
