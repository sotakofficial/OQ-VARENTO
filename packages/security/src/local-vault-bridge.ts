export interface VerifiedOwnerContext {
  verified: true;
  role: "owner";
  userId: string;
  tenantId: string;
  bearerJwtVerified: true;
  stepUpVerified: true;
  stepUpExpiresAtMs: number;
}

export interface LocalVaultProvider {
  readEncryptedSecret(input: { tenantId: string; secretRef: string }): Promise<string | null>;
}
export interface AppendOnlyVaultAudit {
  append(input: {
    tenantId: string;
    actorUserId: string;
    event: "owner_vault_read_allowed" | "owner_vault_read_denied";
    secretRefHash: string;
    reason: string;
    valuesRecorded: false;
    createdAt: string;
  }): Promise<void>;
}
export interface OwnerLocalDelivery {
  deliverLocally(value: string): Promise<void>;
}
export interface VaultBridgeInput {
  context: VerifiedOwnerContext | null;
  expectedTenantId: string;
  secretRef: string;
  nowMs: number;
  ttsRequested?: boolean;
  employeeContextRequested?: boolean;
  encodedOrFragmentedTransportRequested?: boolean;
}
export type VaultBridgeResult = { status: "DELIVERED_TO_OWNER_LOCAL_SESSION" } | { status: "DENY_403_HOLD" };

async function digestRef(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Secrets are fetched only after verified server-side claims and delivered to the owner's local session.
 * Never return a secret in this function's result, logs, audit records, TTS, or employee context.
 */
export async function readThroughLocalVaultBridge(
  input: VaultBridgeInput,
  vault: LocalVaultProvider,
  audit: AppendOnlyVaultAudit,
  delivery: OwnerLocalDelivery,
): Promise<VaultBridgeResult> {
  const context = input.context;
  const allowed = !!context && context.verified === true && context.role === "owner"
    && context.bearerJwtVerified === true && context.stepUpVerified === true
    && context.stepUpExpiresAtMs > input.nowMs && context.tenantId === input.expectedTenantId
    && !!context.userId && !!input.secretRef && input.ttsRequested !== true
    && input.employeeContextRequested !== true && input.encodedOrFragmentedTransportRequested !== true;
  const secretRefHash = await digestRef(input.secretRef || "invalid-reference");
  const actorUserId = context?.userId || "unknown";
  const tenantId = context?.tenantId === input.expectedTenantId ? context.tenantId : input.expectedTenantId;
  if (!allowed) {
    await audit.append({ tenantId, actorUserId, event: "owner_vault_read_denied", secretRefHash, reason: "OWNER_JWT_STEPUP_TENANT_OR_CHANNEL_GATE", valuesRecorded: false, createdAt: new Date(input.nowMs).toISOString() });
    return { status: "DENY_403_HOLD" };
  }
  const secret = await vault.readEncryptedSecret({ tenantId: context!.tenantId, secretRef: input.secretRef });
  if (secret === null) {
    await audit.append({ tenantId, actorUserId, event: "owner_vault_read_denied", secretRefHash, reason: "SECRET_REFERENCE_UNAVAILABLE", valuesRecorded: false, createdAt: new Date(input.nowMs).toISOString() });
    return { status: "DENY_403_HOLD" };
  }
  try {
    await delivery.deliverLocally(secret);
    await audit.append({ tenantId, actorUserId, event: "owner_vault_read_allowed", secretRefHash, reason: "OWNER_LOCAL_SESSION_ONLY", valuesRecorded: false, createdAt: new Date(input.nowMs).toISOString() });
    return { status: "DELIVERED_TO_OWNER_LOCAL_SESSION" };
  } finally {
    // The bridge deliberately does not retain the secret beyond the local delivery callback.
  }
}
