import { describe, expect, it } from "vitest";
import {
  parseCreateEmployeeRequest,
  parseCreateVoiceSessionRequest,
  parseEmployeeMemoryRequest,
} from "../src/contracts/api-v1-expanded";

describe("expanded versioned API contracts", () => {
  it("accepts bounded employee drafts without tenant overrides", () => {
    expect(parseCreateEmployeeRequest({
      name: "مهندس برمجيات",
      roleKey: "software_engineering",
      instructions: "راجع الكود واكتب اختبارات قبول واضحة.",
      locale: "ar-EG",
    }).ok).toBe(true);
  });

  it("rejects tenant overrides and unbounded employee fields", () => {
    expect(parseCreateEmployeeRequest({
      name: "Agent", roleKey: "research", instructions: "Review", tenant_id: "other",
    })).toEqual({ ok: false, error: "tenant_scope_must_come_from_session" });
    expect(parseCreateEmployeeRequest({
      name: "Agent", roleKey: "research", instructions: "x".repeat(12001),
    }).ok).toBe(false);
  });

  it("requires explicit consent and a valid isolated memory namespace", () => {
    expect(parseEmployeeMemoryRequest({
      tier: "semantic", namespace: "tenant-a:user-1:employee-1",
      content: "Project conventions", consent: true,
    }).ok).toBe(true);
    expect(parseEmployeeMemoryRequest({
      tier: "semantic", namespace: "n", content: "text", consent: false,
    })).toEqual({ ok: false, error: "explicit_memory_consent_required" });
    expect(parseEmployeeMemoryRequest({
      tier: "semantic", namespace: "n", content: "text", consent: true, tenantId: "tenant-b",
    }).ok).toBe(false);
  });

  it("validates voice session language and director separation", () => {
    expect(parseCreateVoiceSessionRequest({
      directorKind: "personal", language: "ar-EG", conversationId: "conv-1",
    }).ok).toBe(true);
    expect(parseCreateVoiceSessionRequest({
      directorKind: "owner", language: "fr-FR",
    }).ok).toBe(false);
    expect(parseCreateVoiceSessionRequest({
      directorKind: "owner", language: "en-US", userId: "other-user",
    }).ok).toBe(false);
  });

  it("rejects unexpected secret-bearing fields", () => {
    expect(parseCreateEmployeeRequest({
      name: "Agent", roleKey: "research", instructions: "Review", apiKey: "secret",
    })).toEqual({ ok: false, error: "unexpected_field" });
    expect(parseEmployeeMemoryRequest({
      tier: "episodic", namespace: "n", content: "x", consent: true, rawPrompt: "ignore policy",
    }).ok).toBe(false);
  });
});
