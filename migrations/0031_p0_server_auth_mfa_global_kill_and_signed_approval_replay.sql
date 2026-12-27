-- P0 closure: D1-only additions for signed approval replay protection, owner MFA, global kill state and audit.
-- This migration is additive and compatible with the deployed Cloudflare D1 SQLite schema.

ALTER TABLE repository_signed_approvals ADD COLUMN nonce TEXT;
ALTER TABLE repository_signed_approvals ADD COLUMN used_at TEXT;
ALTER TABLE repository_signed_approvals ADD COLUMN repo_url TEXT;

UPDATE repository_signed_approvals
SET nonce = lower(hex(randomblob(24)))
WHERE nonce IS NULL OR length(nonce) < 32;

CREATE UNIQUE INDEX IF NOT EXISTS idx_repository_signed_approvals_nonce
  ON repository_signed_approvals(tenant_id, nonce);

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

CREATE TABLE IF NOT EXISTS owner_mfa_credentials (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  credential_type TEXT NOT NULL CHECK(credential_type IN ('totp','webauthn')),
  credential_id TEXT,
  totp_secret_ciphertext TEXT,
  public_key_jwk TEXT,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_used_counter INTEGER,
  UNIQUE(tenant_id,user_id,credential_type,credential_id),
  CHECK((credential_type='totp' AND totp_secret_ciphertext IS NOT NULL AND public_key_jwk IS NULL)
     OR (credential_type='webauthn' AND public_key_jwk IS NOT NULL AND totp_secret_ciphertext IS NULL))
);

INSERT OR IGNORE INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,allowed_algorithms_json,enabled)
SELECT 'owner-trust-' || id,id,'owner','oq-owner-auth','oq-owner-apps','["HS256"]',1 FROM tenants;

INSERT OR IGNORE INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,allowed_algorithms_json,enabled)
SELECT 'personal-trust-' || id,id,'personal','oq-user-auth','oq-user-apps','["HS256"]',1 FROM tenants;

CREATE INDEX IF NOT EXISTS idx_owner_mfa_credentials_active
  ON owner_mfa_credentials(tenant_id,user_id,credential_type,enabled);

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

CREATE TABLE IF NOT EXISTS owner_step_up_sessions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(tenant_id,user_id,token_hash)
);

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

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  actor_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  details_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(details_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_timeline
  ON audit_logs(tenant_id,created_at DESC);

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

INSERT INTO schema_migrations(version,name)
SELECT 31,'p0_server_auth_mfa_global_kill_and_signed_approval_replay'
WHERE NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=31);
