import { describe, expect, it, vi } from "vitest";
import {
  readThroughLocalVaultBridge,
  type AppendOnlyVaultAudit,
  type LocalVaultProvider,
  type OwnerLocalDelivery,
  type VerifiedOwnerContext,
  type VaultBridgeInput,
} from "../../packages/security/src/local-vault-bridge";

const NOW = Date.parse("2026-12-31T12:00:00.000Z");
const EXPECTED_TENANT = "tenant-owner";
const SECRET_REF = "vault://tenant-owner/provider/api-key";
const SECRET_VALUE = "test-secret-value-must-never-enter-audit";
const OWNER_CONTEXT: VerifiedOwnerContext = {
  verified: true,
  role: "owner",
  userId: "owner-user-1",
  tenantId: EXPECTED_TENANT,
  bearerJwtVerified: true,
  stepUpVerified: true,
  stepUpExpiresAtMs: NOW + 60_000,
};

type AuditEntry = Parameters<AppendOnlyVaultAudit["append"]>[0];

function createHarness(overrides: Partial<VaultBridgeInput> = {}) {
  const auditEntries: AuditEntry[] = [];
  const vault: LocalVaultProvider = {
    readEncryptedSecret: vi.fn(async () => SECRET_VALUE),
  };
  const audit: AppendOnlyVaultAudit = {
    append: vi.fn(async (entry: AuditEntry) => {
      auditEntries.push(entry);
    }),
  };
  const delivery: OwnerLocalDelivery = {
    deliverLocally: vi.fn(async () => undefined),
  };
  const input: VaultBridgeInput = {
    context: OWNER_CONTEXT,
    expectedTenantId: EXPECTED_TENANT,
    secretRef: SECRET_REF,
    nowMs: NOW,
    ...overrides,
  };

  return { input, vault, audit, delivery, auditEntries };
}

async function expectedSha256(value: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

describe("Local Vault Bridge — fail-closed security regressions", () => {
  it.each([
    ["missing verified session", null],
    [
      "unverified session",
      { ...OWNER_CONTEXT, verified: false } as unknown as VerifiedOwnerContext,
    ],
    [
      "non-owner identity",
      { ...OWNER_CONTEXT, role: "agent" } as unknown as VerifiedOwnerContext,
    ],
    [
      "unverified Bearer JWT",
      { ...OWNER_CONTEXT, bearerJwtVerified: false } as unknown as VerifiedOwnerContext,
    ],
    [
      "unverified Step-up",
      { ...OWNER_CONTEXT, stepUpVerified: false } as unknown as VerifiedOwnerContext,
    ],
    [
      "expired Step-up",
      { ...OWNER_CONTEXT, stepUpExpiresAtMs: NOW } as VerifiedOwnerContext,
    ],
    [
      "missing owner user identity",
      { ...OWNER_CONTEXT, userId: "" } as VerifiedOwnerContext,
    ],
  ] as const)("denies %s without calling the provider or delivery", async (_label, context) => {
    const h = createHarness({ context });

    const result = await readThroughLocalVaultBridge(h.input, h.vault, h.audit, h.delivery);

    expect(result).toEqual({ status: "DENY_403_HOLD" });
    expect(h.vault.readEncryptedSecret).not.toHaveBeenCalled();
    expect(h.delivery.deliverLocally).not.toHaveBeenCalled();
    expect(h.audit.append).toHaveBeenCalledTimes(1);
    expect(h.auditEntries[0]).toMatchObject({
      event: "owner_vault_read_denied",
      reason: "OWNER_JWT_STEPUP_TENANT_OR_CHANNEL_GATE",
      valuesRecorded: false,
    });
  });

  it("denies a tenant mismatch before any secret read or delivery", async () => {
    const h = createHarness({
      context: { ...OWNER_CONTEXT, tenantId: "tenant-attacker" },
    });

    const result = await readThroughLocalVaultBridge(h.input, h.vault, h.audit, h.delivery);

    expect(result).toEqual({ status: "DENY_403_HOLD" });
    expect(h.vault.readEncryptedSecret).not.toHaveBeenCalled();
    expect(h.delivery.deliverLocally).not.toHaveBeenCalled();
    expect(h.auditEntries[0]).toMatchObject({
      tenantId: EXPECTED_TENANT,
      event: "owner_vault_read_denied",
      valuesRecorded: false,
    });
  });

  it.each([
    ["TTS", { ttsRequested: true }],
    ["employee context", { employeeContextRequested: true }],
    ["encoded or fragmented transport", { encodedOrFragmentedTransportRequested: true }],
  ] as const)("denies %s delivery channels before reading a secret", async (_label, channel) => {
    const h = createHarness(channel);

    const result = await readThroughLocalVaultBridge(h.input, h.vault, h.audit, h.delivery);

    expect(result).toEqual({ status: "DENY_403_HOLD" });
    expect(h.vault.readEncryptedSecret).not.toHaveBeenCalled();
    expect(h.delivery.deliverLocally).not.toHaveBeenCalled();
    expect(h.auditEntries[0]).toMatchObject({
      event: "owner_vault_read_denied",
      valuesRecorded: false,
    });
  });

  it("denies an empty secret reference without calling the provider", async () => {
    const h = createHarness({ secretRef: "" });

    const result = await readThroughLocalVaultBridge(h.input, h.vault, h.audit, h.delivery);

    expect(result).toEqual({ status: "DENY_403_HOLD" });
    expect(h.vault.readEncryptedSecret).not.toHaveBeenCalled();
    expect(h.delivery.deliverLocally).not.toHaveBeenCalled();
    expect(h.auditEntries[0]?.secretRefHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("fails closed when the provider cannot resolve the secret", async () => {
    const h = createHarness();
    vi.mocked(h.vault.readEncryptedSecret).mockResolvedValueOnce(null);

    const result = await readThroughLocalVaultBridge(h.input, h.vault, h.audit, h.delivery);

    expect(result).toEqual({ status: "DENY_403_HOLD" });
    expect(h.vault.readEncryptedSecret).toHaveBeenCalledWith({
      tenantId: EXPECTED_TENANT,
      secretRef: SECRET_REF,
    });
    expect(h.delivery.deliverLocally).not.toHaveBeenCalled();
    expect(h.auditEntries).toHaveLength(1);
    expect(h.auditEntries[0]).toMatchObject({
      event: "owner_vault_read_denied",
      reason: "SECRET_REFERENCE_UNAVAILABLE",
      valuesRecorded: false,
    });
  });

  it("delivers only through the owner-local callback and audits a hash, never the secret", async () => {
    const h = createHarness();

    const result = await readThroughLocalVaultBridge(h.input, h.vault, h.audit, h.delivery);

    expect(result).toEqual({ status: "DELIVERED_TO_OWNER_LOCAL_SESSION" });
    expect(h.vault.readEncryptedSecret).toHaveBeenCalledTimes(1);
    expect(h.delivery.deliverLocally).toHaveBeenCalledTimes(1);
    expect(h.delivery.deliverLocally).toHaveBeenCalledWith(SECRET_VALUE);
    expect(h.audit.append).toHaveBeenCalledTimes(1);
    expect(h.auditEntries[0]).toMatchObject({
      tenantId: EXPECTED_TENANT,
      actorUserId: OWNER_CONTEXT.userId,
      event: "owner_vault_read_allowed",
      reason: "OWNER_LOCAL_SESSION_ONLY",
      secretRefHash: await expectedSha256(SECRET_REF),
      valuesRecorded: false,
    });

    const serializedAudit = JSON.stringify(h.auditEntries);
    expect(serializedAudit).not.toContain(SECRET_VALUE);
    expect(serializedAudit).not.toContain(SECRET_REF);
    expect(JSON.stringify(result)).not.toContain(SECRET_VALUE);
  });
});
