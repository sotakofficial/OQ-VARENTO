-- OQ VARENTO Phase 2: write-once tenant birthdate approvals and append-only audit_events.
-- Additive and independent of migration 0034.
CREATE TABLE IF NOT EXISTS tenant_birthdate_approvals (
 tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE RESTRICT,
 birthdate_value TEXT NOT NULL DEFAULT '2027-01-01' CHECK (birthdate_value='2027-01-01'),
 approved_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 approval_source TEXT NOT NULL CHECK (approval_source='OWNER_STEP_UP'),
 approved_at TEXT NOT NULL CHECK (length(trim(approved_at))>0)
);
CREATE TRIGGER IF NOT EXISTS trg_tenant_birthdate_approvals_actor_scope_insert BEFORE INSERT ON tenant_birthdate_approvals
BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM tenant_memberships m WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.approved_by) THEN RAISE(ABORT,'tenant_birthdate_approval_actor_scope_mismatch') END; END;
CREATE TRIGGER IF NOT EXISTS trg_tenant_birthdate_approvals_no_update BEFORE UPDATE ON tenant_birthdate_approvals
BEGIN SELECT RAISE(ABORT,'tenant_birthdate_approval_write_once'); END;
CREATE TRIGGER IF NOT EXISTS trg_tenant_birthdate_approvals_no_delete BEFORE DELETE ON tenant_birthdate_approvals
BEGIN SELECT RAISE(ABORT,'tenant_birthdate_approval_write_once'); END;
CREATE TRIGGER IF NOT EXISTS trg_audit_events_append_only_update BEFORE UPDATE ON audit_events
BEGIN SELECT RAISE(ABORT,'audit_events_append_only'); END;
CREATE TRIGGER IF NOT EXISTS trg_audit_events_append_only_delete BEFORE DELETE ON audit_events
BEGIN SELECT RAISE(ABORT,'audit_events_append_only'); END;
INSERT INTO schema_migrations(version,name) SELECT 35,'phase2_write_once_birthdate_and_append_only_audit_events' WHERE NOT EXISTS(SELECT 1 FROM schema_migrations WHERE version=35);
