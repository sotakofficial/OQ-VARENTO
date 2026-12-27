import {
  authorizeProtectionAction,
  type ProtectionScope
} from "./protection-teams";

export interface HoneypotEvidenceInput {
  readonly event_id: string;
  readonly scope: ProtectionScope;
  readonly actor_id: "SEC-HONEYPOT-001";
  readonly observed_at: string;
  readonly signal_type: string;
  /** A digest or redacted signal summary only; never store secrets or raw credentials. */
  readonly evidence_digest: string;
}
export interface HoneypotEvidenceRecord extends HoneypotEvidenceInput {
  readonly sequence: number;
  readonly previous_hash: string;
  readonly record_hash: string;
}
export interface AppendOnlyHoneypotStore {
  /** Implementations must enforce append-only storage and compare-and-append on expectedPreviousHash. */
  append(record: HoneypotEvidenceRecord, expectedPreviousHash: string): Promise<void>;
  /** Returns records for exactly the supplied triple scope, ordered by sequence ascending. */
  list(scope: ProtectionScope): Promise<readonly HoneypotEvidenceRecord[]>;
}
export interface HoneypotLedgerContext {
  readonly environment: "STAGING" | "EVAL_SANDBOX";
  readonly scope: ProtectionScope;
}
const ZERO_HASH = "0".repeat(64);
const encoder = new TextEncoder();

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
function canonicalRecord(record: Omit<HoneypotEvidenceRecord, "record_hash">): string {
  return JSON.stringify({
    event_id: record.event_id,
    scope: {
      tenant_id: record.scope.tenant_id,
      project_id: record.scope.project_id,
      employee_agent_id: record.scope.employee_agent_id
    },
    actor_id: record.actor_id,
    observed_at: record.observed_at,
    signal_type: record.signal_type,
    evidence_digest: record.evidence_digest,
    sequence: record.sequence,
    previous_hash: record.previous_hash
  });
}
async function computeRecordHash(record: Omit<HoneypotEvidenceRecord, "record_hash">): Promise<string> {
  return sha256(canonicalRecord(record));
}
function sameScope(a: ProtectionScope, b: ProtectionScope): boolean {
  return a.tenant_id === b.tenant_id &&
    a.project_id === b.project_id &&
    a.employee_agent_id === b.employee_agent_id;
}

export async function verifyHoneypotEvidenceChain(
  records: readonly HoneypotEvidenceRecord[],
  expectedScope: ProtectionScope
): Promise<{ readonly valid: boolean; readonly count: number; readonly headHash: string }> {
  let previousHash = ZERO_HASH;
  let expectedSequence = 1;
  for (const record of records) {
    if (!sameScope(record.scope, expectedScope)) throw new Error("HONEYPOT_SCOPE_CROSSOVER");
    if (record.sequence !== expectedSequence) throw new Error("HONEYPOT_SEQUENCE_GAP");
    if (record.previous_hash !== previousHash) throw new Error("HONEYPOT_PREVIOUS_HASH_MISMATCH");
    const { record_hash: _recordHash, ...unsigned } = record;
    const actualHash = await computeRecordHash(unsigned);
    if (actualHash !== record.record_hash) throw new Error("HONEYPOT_SHA256_CHAIN_INVALID");
    previousHash = actualHash;
    expectedSequence += 1;
  }
  return { valid: true, count: records.length, headHash: previousHash };
}

export async function appendHoneypotEvidence(
  store: AppendOnlyHoneypotStore,
  context: HoneypotLedgerContext,
  input: Omit<HoneypotEvidenceInput, "scope" | "actor_id">
): Promise<HoneypotEvidenceRecord> {
  const actorId = "SEC-HONEYPOT-001" as const;
  authorizeProtectionAction({
    actorId,
    capability: "honeypot:evidence:append",
    environment: context.environment,
    scope: context.scope
  });
  if (!input.event_id.trim() || !input.signal_type.trim() || !/^[a-f0-9]{64}$/i.test(input.evidence_digest)) {
    throw new Error("HONEYPOT_EVIDENCE_INPUT_INVALID");
  }
  if (!Number.isFinite(Date.parse(input.observed_at))) throw new Error("HONEYPOT_TIMESTAMP_INVALID");
  const existing = await store.list(context.scope);
  const verified = await verifyHoneypotEvidenceChain(existing, context.scope);
  const unsigned = {
    event_id: input.event_id,
    scope: context.scope,
    actor_id: actorId,
    observed_at: input.observed_at,
    signal_type: input.signal_type,
    evidence_digest: input.evidence_digest.toLowerCase(),
    sequence: verified.count + 1,
    previous_hash: verified.headHash
  };
  const record: HoneypotEvidenceRecord = {
    ...unsigned,
    record_hash: await computeRecordHash(unsigned)
  };
  await store.append(record, verified.headHash);
  return record;
}

export async function verifyHoneypotEvidence(
  store: AppendOnlyHoneypotStore,
  context: HoneypotLedgerContext
): Promise<{ readonly valid: boolean; readonly count: number; readonly headHash: string }> {
  authorizeProtectionAction({
    actorId: "SEC-HONEYPOT-001",
    capability: "honeypot:evidence:verify",
    environment: context.environment,
    scope: context.scope
  });
  return verifyHoneypotEvidenceChain(await store.list(context.scope), context.scope);
}
