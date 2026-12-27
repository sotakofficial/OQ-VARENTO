import type { AppendOnlyHoneypotStore, HoneypotEvidenceRecord } from "./honeypot-evidence-ledger";
import type { ProtectionScope } from "./protection-teams";

interface D1StatementLike {
  bind(...values: unknown[]): D1StatementLike;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
  run(): Promise<{ meta?: { changes?: number } }>;
}
interface D1DatabaseLike {
  prepare(sql: string): D1StatementLike;
}
const ZERO_HASH = "0".repeat(64);

interface StoredHoneypotRow {
  tenant_id: string;
  project_id: string;
  employee_agent_id: string;
  sequence: number;
  event_id: string;
  actor_id: "SEC-HONEYPOT-001";
  observed_at: string;
  signal_type: string;
  evidence_digest: string;
  previous_hash: string;
  record_hash: string;
}

/**
 * Durable Cloudflare D1 adapter. append() is a single conditional INSERT, so
 * the expected head hash and next sequence are compared atomically by SQLite.
 * The database migration adds immutable UPDATE/DELETE triggers.
 */
export class D1HoneypotEvidenceStore implements AppendOnlyHoneypotStore {
  constructor(private readonly db: D1DatabaseLike) {}

  async append(record: HoneypotEvidenceRecord, expectedPreviousHash: string): Promise<void> {
    if (!record.scope.tenant_id || !record.scope.project_id || !record.scope.employee_agent_id ||
        record.actor_id !== "SEC-HONEYPOT-001" ||
        record.previous_hash !== expectedPreviousHash || !Number.isSafeInteger(record.sequence) || record.sequence < 1) {
      throw new Error("HONEYPOT_COMPARE_AND_APPEND_INVALID");
    }
    const result = await this.db.prepare(
      "INSERT INTO honeypot_evidence_ledger " +
      "(tenant_id,project_id,employee_agent_id,sequence,event_id,actor_id,observed_at,signal_type,evidence_digest,previous_hash,record_hash) " +
      "SELECT ?,?,?,?,?,?,?,?,?,?,? " +
      "WHERE ? = COALESCE((SELECT MAX(sequence)+1 FROM honeypot_evidence_ledger WHERE tenant_id=? AND project_id=? AND employee_agent_id=?),1) " +
      "AND ? = COALESCE((SELECT record_hash FROM honeypot_evidence_ledger WHERE tenant_id=? AND project_id=? AND employee_agent_id=? ORDER BY sequence DESC LIMIT 1),?)"
    ).bind(
      record.scope.tenant_id, record.scope.project_id, record.scope.employee_agent_id,
      record.sequence, record.event_id, record.actor_id, record.observed_at, record.signal_type,
      record.evidence_digest, record.previous_hash, record.record_hash,
      record.sequence,
      record.scope.tenant_id, record.scope.project_id, record.scope.employee_agent_id,
      expectedPreviousHash,
      record.scope.tenant_id, record.scope.project_id, record.scope.employee_agent_id,
      ZERO_HASH
    ).run();
    if (result.meta?.changes !== 1) throw new Error("HONEYPOT_COMPARE_AND_APPEND_CONFLICT");
  }

  async list(scope: ProtectionScope): Promise<readonly HoneypotEvidenceRecord[]> {
    const result = await this.db.prepare(
      "SELECT tenant_id,project_id,employee_agent_id,sequence,event_id,actor_id,observed_at,signal_type,evidence_digest,previous_hash,record_hash " +
      "FROM honeypot_evidence_ledger WHERE tenant_id=? AND project_id=? AND employee_agent_id=? ORDER BY sequence ASC"
    ).bind(scope.tenant_id, scope.project_id, scope.employee_agent_id).all<StoredHoneypotRow>();
    return (result.results || []).map((row) => ({
      event_id: row.event_id,
      scope: {
        tenant_id: row.tenant_id,
        project_id: row.project_id,
        employee_agent_id: row.employee_agent_id
      },
      actor_id: row.actor_id,
      observed_at: row.observed_at,
      signal_type: row.signal_type,
      evidence_digest: row.evidence_digest,
      sequence: Number(row.sequence),
      previous_hash: row.previous_hash,
      record_hash: row.record_hash
    }));
  }
}

export function createD1HoneypotEvidenceStore(db: D1DatabaseLike): D1HoneypotEvidenceStore {
  return new D1HoneypotEvidenceStore(db);
}
