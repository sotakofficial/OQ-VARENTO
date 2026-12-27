-- OQ VARENTO: durable append-only Honeypot evidence and independent channel-gate audit.
-- This migration is source-controlled only in this change; never apply it to a live database here.

CREATE TABLE IF NOT EXISTS honeypot_evidence_ledger (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  employee_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  sequence INTEGER NOT NULL CHECK(sequence > 0),
  event_id TEXT NOT NULL CHECK(length(trim(event_id)) BETWEEN 1 AND 200),
  actor_id TEXT NOT NULL CHECK(actor_id='SEC-HONEYPOT-001'),
  observed_at TEXT NOT NULL,
  signal_type TEXT NOT NULL CHECK(length(trim(signal_type)) BETWEEN 1 AND 120),
  evidence_digest TEXT NOT NULL CHECK(length(evidence_digest)=64 AND evidence_digest NOT GLOB '*[^0-9a-f]*'),
  previous_hash TEXT NOT NULL CHECK(length(previous_hash)=64 AND previous_hash NOT GLOB '*[^0-9a-f]*'),
  record_hash TEXT NOT NULL CHECK(length(record_hash)=64 AND record_hash NOT GLOB '*[^0-9a-f]*'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(tenant_id,project_id,employee_agent_id,sequence),
  UNIQUE(tenant_id,project_id,employee_agent_id,event_id),
  UNIQUE(tenant_id,project_id,employee_agent_id,record_hash)
);
CREATE INDEX IF NOT EXISTS idx_honeypot_evidence_scope_head
  ON honeypot_evidence_ledger(tenant_id,project_id,employee_agent_id,sequence DESC);

CREATE TRIGGER IF NOT EXISTS trg_honeypot_evidence_scope_insert
BEFORE INSERT ON honeypot_evidence_ledger
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM projects WHERE id=NEW.project_id AND tenant_id=NEW.tenant_id
  ) THEN RAISE(ABORT,'honeypot_project_scope_mismatch') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM agents WHERE id=NEW.employee_agent_id AND tenant_id=NEW.tenant_id
  ) THEN RAISE(ABORT,'honeypot_employee_scope_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_honeypot_evidence_no_update
BEFORE UPDATE ON honeypot_evidence_ledger
BEGIN SELECT RAISE(ABORT,'honeypot_evidence_is_append_only'); END;
CREATE TRIGGER IF NOT EXISTS trg_honeypot_evidence_no_delete
BEFORE DELETE ON honeypot_evidence_ledger
BEGIN SELECT RAISE(ABORT,'honeypot_evidence_is_append_only'); END;

CREATE TABLE IF NOT EXISTS channel_gate_review_audit (
  id TEXT PRIMARY KEY,
  audit_ref TEXT NOT NULL UNIQUE CHECK(length(trim(audit_ref)) BETWEEN 1 AND 200),
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  employee_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  action TEXT NOT NULL CHECK(action IN ('schedule','publish','monetization_request')),
  gate_status TEXT NOT NULL CHECK(gate_status IN ('PASS','HOLD')),
  primary_reviewer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  primary_reviewer_session_id TEXT NOT NULL,
  secondary_reviewer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  secondary_reviewer_session_id TEXT NOT NULL,
  reason_codes_json TEXT NOT NULL CHECK(json_valid(reason_codes_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(primary_reviewer_user_id <> secondary_reviewer_user_id),
  CHECK(primary_reviewer_session_id <> secondary_reviewer_session_id)
);
CREATE INDEX IF NOT EXISTS idx_channel_gate_review_audit_scope_timeline
  ON channel_gate_review_audit(tenant_id,project_id,employee_agent_id,created_at DESC);

CREATE TRIGGER IF NOT EXISTS trg_channel_gate_audit_scope_insert
BEFORE INSERT ON channel_gate_review_audit
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM projects WHERE id=NEW.project_id AND tenant_id=NEW.tenant_id
  ) THEN RAISE(ABORT,'channel_gate_project_scope_mismatch') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM agents WHERE id=NEW.employee_agent_id AND tenant_id=NEW.tenant_id
  ) THEN RAISE(ABORT,'channel_gate_employee_scope_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_channel_gate_audit_no_update
BEFORE UPDATE ON channel_gate_review_audit
BEGIN SELECT RAISE(ABORT,'channel_gate_audit_is_append_only'); END;
CREATE TRIGGER IF NOT EXISTS trg_channel_gate_audit_no_delete
BEFORE DELETE ON channel_gate_review_audit
BEGIN SELECT RAISE(ABORT,'channel_gate_audit_is_append_only'); END;

INSERT INTO schema_migrations(version,name)
SELECT 34,'append_only_security_evidence_and_channel_gate_audit'
WHERE NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=34);
