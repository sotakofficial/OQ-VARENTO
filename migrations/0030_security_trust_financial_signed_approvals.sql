-- OQ VARENTO Phase 5 — security trust, financial deny-by-default, and signed execution approvals.
-- D1/SQLite migration 0030. Additive only; do not introduce a parallel PostgreSQL database.
-- Cryptographic signing keys remain in the Worker secret manager; D1 stores signatures and evidence only.

ALTER TABLE agent_runtime_controls
  ADD COLUMN billing_kill_lock_enabled INTEGER NOT NULL DEFAULT 1
  CHECK (billing_kill_lock_enabled IN (0,1));
ALTER TABLE agent_runtime_controls
  ADD COLUMN billing_lock_reason TEXT NOT NULL DEFAULT 'default_deny';

CREATE TABLE IF NOT EXISTS auth_trust_policies (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  session_surface TEXT NOT NULL CHECK(session_surface IN ('personal','owner')),
  issuer TEXT NOT NULL CHECK(length(trim(issuer)) BETWEEN 1 AND 512),
  audience TEXT NOT NULL CHECK(length(trim(audience)) BETWEEN 1 AND 512),
  allowed_algorithms_json TEXT NOT NULL DEFAULT '["EdDSA","RS256"]' CHECK(json_valid(allowed_algorithms_json)),
  max_token_age_seconds INTEGER NOT NULL DEFAULT 900 CHECK(max_token_age_seconds BETWEEN 60 AND 3600),
  clock_skew_seconds INTEGER NOT NULL DEFAULT 60 CHECK(clock_skew_seconds BETWEEN 0 AND 300),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,session_surface),
  UNIQUE(tenant_id,id)
);

CREATE TABLE IF NOT EXISTS employee_role_catalog (
  employee_code TEXT PRIMARY KEY,
  role_key TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  mandate TEXT NOT NULL,
  policy_json TEXT NOT NULL CHECK(json_valid(policy_json)),
  is_system INTEGER NOT NULL DEFAULT 1 CHECK(is_system IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT OR IGNORE INTO employee_role_catalog
  (employee_code,role_key,display_name,mandate,policy_json)
VALUES
  ('EMP-023','security_engineering','Security Engineering Employee',
   'Threat modelling, security review, tenant-isolation verification, incident triage, and emergency stop recommendations.',
   '{"leastPrivilege":true,"mayReadSecurityEvidence":true,"mayRunApprovedSecurityTests":true,"mayRecommendKillSwitch":true,"mayDisableBilling":true,"mayApproveOwnChanges":false,"mayGrantCredentials":false,"mayReadSecretValues":false,"mayChangeProduction":false,"mayDeployProduction":false,"mayBypassOwnerApproval":false}');

CREATE TABLE IF NOT EXISTS repository_signed_approvals (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  approval_id TEXT NOT NULL REFERENCES approvals(id) ON DELETE RESTRICT,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  employee_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  repository_owner TEXT NOT NULL CHECK(length(repository_owner) BETWEEN 1 AND 100),
  repository_name TEXT NOT NULL CHECK(length(repository_name) BETWEEN 1 AND 100),
  branch_name TEXT NOT NULL CHECK(length(branch_name) BETWEEN 1 AND 255),
  commit_sha TEXT NOT NULL CHECK(length(commit_sha) BETWEEN 40 AND 64 AND commit_sha NOT GLOB '*[^0-9a-fA-F]*'),
  tests_manifest_sha256 TEXT NOT NULL CHECK(length(tests_manifest_sha256)=64 AND tests_manifest_sha256 NOT GLOB '*[^0-9a-fA-F]*'),
  payload_sha256 TEXT NOT NULL CHECK(length(payload_sha256)=64 AND payload_sha256 NOT GLOB '*[^0-9a-fA-F]*'),
  signature_algorithm TEXT NOT NULL DEFAULT 'HMAC-SHA256' CHECK(signature_algorithm='HMAC-SHA256'),
  signature_b64 TEXT NOT NULL CHECK(length(signature_b64) BETWEEN 40 AND 512),
  signing_key_version TEXT NOT NULL CHECK(length(signing_key_version) BETWEEN 1 AND 80),
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id),
  UNIQUE(tenant_id,approval_id)
);
CREATE INDEX IF NOT EXISTS idx_repository_signed_approvals_pending
  ON repository_signed_approvals(tenant_id,project_id,expires_at,consumed_at);

CREATE TRIGGER IF NOT EXISTS trg_auth_trust_policy_actor_insert
BEFORE INSERT ON auth_trust_policies
WHEN NEW.created_by IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM tenant_memberships
    WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by AND role IN ('owner','admin')
  ) THEN RAISE(ABORT,'auth_trust_policy_actor_forbidden') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_auth_trust_policy_actor_update
BEFORE UPDATE ON auth_trust_policies
WHEN NEW.created_by IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM tenant_memberships
    WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by AND role IN ('owner','admin')
  ) THEN RAISE(ABORT,'auth_trust_policy_actor_forbidden') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_repository_signed_approval_scope_insert
BEFORE INSERT ON repository_signed_approvals
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM approvals WHERE id=NEW.approval_id) IS NOT NEW.tenant_id
    THEN RAISE(ABORT,'signed_approval_tenant_mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id
    THEN RAISE(ABORT,'signed_approval_project_tenant_mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id
    THEN RAISE(ABORT,'signed_approval_employee_tenant_mismatch') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM tenant_memberships WHERE tenant_id=NEW.tenant_id AND user_id=NEW.created_by AND role='owner'
  ) THEN RAISE(ABORT,'signed_approval_creator_must_be_owner') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_repository_signed_approval_scope_update
BEFORE UPDATE ON repository_signed_approvals
BEGIN
  SELECT CASE WHEN (SELECT tenant_id FROM approvals WHERE id=NEW.approval_id) IS NOT NEW.tenant_id
    THEN RAISE(ABORT,'signed_approval_tenant_mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id
    THEN RAISE(ABORT,'signed_approval_project_tenant_mismatch') END;
  SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id
    THEN RAISE(ABORT,'signed_approval_employee_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_repository_signed_approval_immutable_binding
BEFORE UPDATE ON repository_signed_approvals
WHEN OLD.consumed_at IS NOT NULL
  OR NEW.tenant_id IS NOT OLD.tenant_id
  OR NEW.approval_id IS NOT OLD.approval_id
  OR NEW.project_id IS NOT OLD.project_id
  OR NEW.employee_agent_id IS NOT OLD.employee_agent_id
  OR NEW.repository_owner IS NOT OLD.repository_owner
  OR NEW.repository_name IS NOT OLD.repository_name
  OR NEW.branch_name IS NOT OLD.branch_name
  OR NEW.commit_sha IS NOT OLD.commit_sha
  OR NEW.tests_manifest_sha256 IS NOT OLD.tests_manifest_sha256
  OR NEW.payload_sha256 IS NOT OLD.payload_sha256
  OR NEW.signature_b64 IS NOT OLD.signature_b64
  OR NEW.signing_key_version IS NOT OLD.signing_key_version
BEGIN
  SELECT RAISE(ABORT,'signed_approval_binding_immutable');
END;

INSERT INTO schema_migrations(version,name)
SELECT 30,'security_trust_financial_and_signed_approvals'
WHERE NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=30);
