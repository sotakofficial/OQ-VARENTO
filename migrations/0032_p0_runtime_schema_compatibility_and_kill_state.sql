-- P0 runtime compatibility patch for D1 installations where migration 31 was already
-- recorded by the earlier p0_security_closure rollout. Safe to run after either
-- the repository migration 0031 or the previously deployed schema version 31.

CREATE TABLE IF NOT EXISTS owner_step_up_challenges (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  challenge_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,id)
);
CREATE INDEX IF NOT EXISTS idx_owner_step_up_challenges_expiry
  ON owner_step_up_challenges(tenant_id,user_id,expires_at,consumed_at);

CREATE TABLE IF NOT EXISTS global_kill_state (
  id INTEGER PRIMARY KEY CHECK(id=1),
  active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1)),
  reason TEXT NOT NULL DEFAULT 'not_activated',
  activated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  activated_at TEXT,
  released_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  released_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT OR IGNORE INTO global_kill_state(id,active,reason) VALUES(1,0,'not_activated');


CREATE TRIGGER IF NOT EXISTS trg_repository_signed_approval_nonce_insert
BEFORE INSERT ON repository_signed_approvals
WHEN NEW.nonce IS NULL OR length(NEW.nonce)<32 OR length(NEW.commit_sha)<>40
  OR NEW.commit_sha GLOB '*[^0-9a-fA-F]*'
BEGIN
  SELECT RAISE(ABORT,'signed_approval_nonce_and_full_commit_required');
END;
CREATE TRIGGER IF NOT EXISTS trg_repository_signed_approval_nonce_immutable
BEFORE UPDATE OF nonce ON repository_signed_approvals
WHEN OLD.used_at IS NOT NULL OR OLD.consumed_at IS NOT NULL
  OR NEW.nonce IS NULL OR length(NEW.nonce)<32
BEGIN
  SELECT RAISE(ABORT,'signed_approval_nonce_immutable');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
BEFORE UPDATE ON audit_logs
BEGIN
  SELECT RAISE(ABORT,'audit_logs_are_append_only');
END;
CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
BEFORE DELETE ON audit_logs
BEGIN
  SELECT RAISE(ABORT,'audit_logs_are_append_only');
END;

-- The P0 Worker verifier currently supports HS256 with per-realm secrets stored
-- as Worker secrets. Preserve existing algorithms and append HS256 for staged rollout.
UPDATE auth_trust_policies
SET allowed_algorithms_json = json_insert(allowed_algorithms_json,'$[#]','HS256')
WHERE json_valid(allowed_algorithms_json)
  AND NOT EXISTS (
    SELECT 1 FROM json_each(auth_trust_policies.allowed_algorithms_json)
    WHERE json_each.value='HS256'
  );

INSERT INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,allowed_algorithms_json,enabled)
SELECT 'p0-owner-trust-' || t.id,t.id,'owner','oq-owner-auth','oq-owner-apps','["HS256"]',1
FROM tenants t
WHERE NOT EXISTS (SELECT 1 FROM auth_trust_policies p WHERE p.tenant_id=t.id AND p.session_surface='owner');

INSERT INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,allowed_algorithms_json,enabled)
SELECT 'p0-personal-trust-' || t.id,t.id,'personal','oq-user-auth','oq-user-apps','["HS256"]',1
FROM tenants t
WHERE NOT EXISTS (SELECT 1 FROM auth_trust_policies p WHERE p.tenant_id=t.id AND p.session_surface='personal');

INSERT INTO schema_migrations(version,name)
SELECT 32,'p0_runtime_schema_compatibility_and_kill_state'
WHERE NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=32);
