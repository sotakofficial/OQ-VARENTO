ALTER TABLE auth_sessions ADD COLUMN issuer TEXT NOT NULL DEFAULT '';
ALTER TABLE auth_sessions ADD COLUMN audience TEXT NOT NULL DEFAULT '';
-- OQ VARENTO P0 closure. D1/SQLite additive migration.
ALTER TABLE repository_signed_approvals ADD COLUMN nonce TEXT NOT NULL DEFAULT '';
ALTER TABLE repository_signed_approvals ADD COLUMN used_at TEXT;
ALTER TABLE repository_signed_approvals ADD COLUMN repo_url TEXT;
UPDATE repository_signed_approvals SET nonce=lower(hex(randomblob(16))) WHERE nonce='';

ALTER TABLE employee_memories ADD COLUMN project_id TEXT REFERENCES projects(id) ON DELETE CASCADE;
ALTER TABLE employee_memory_events ADD COLUMN project_id TEXT REFERENCES projects(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_employee_memories_triple
 ON employee_memories(tenant_id,project_id,employee_agent_id,memory_tier,namespace_key,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_employee_memory_events_triple
 ON employee_memory_events(tenant_id,project_id,employee_agent_id,created_at DESC);

CREATE TABLE IF NOT EXISTS owner_mfa_credentials (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 credential_type TEXT NOT NULL CHECK(credential_type IN ('totp','webauthn')),
 credential_id TEXT, totp_secret_ciphertext TEXT, public_key_jwk TEXT,
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(tenant_id,user_id,credential_type,credential_id)
);
ALTER TABLE owner_mfa_credentials ADD COLUMN last_used_counter INTEGER;
CREATE TABLE IF NOT EXISTS owner_webauthn_challenges (
 id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,token_hash TEXT NOT NULL,
 challenge TEXT NOT NULL,expires_at TEXT NOT NULL,used_at TEXT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_owner_webauthn_challenge
 ON owner_webauthn_challenges(tenant_id,user_id,token_hash,expires_at,used_at);
CREATE TABLE IF NOT EXISTS owner_step_up_sessions (
 id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,token_hash TEXT NOT NULL,
 expires_at TEXT NOT NULL,revoked_at TEXT,created_at TEXT NOT NULL,
 UNIQUE(tenant_id,user_id,token_hash)
);

CREATE TRIGGER IF NOT EXISTS trg_employee_memory_project_insert
BEFORE INSERT ON employee_memories BEGIN
 SELECT CASE WHEN NEW.project_id IS NULL THEN RAISE(ABORT,'employee_memory_project_required') END;
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_project_tenant_mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_employee_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_employee_memory_project_update
BEFORE UPDATE ON employee_memories BEGIN
 SELECT CASE WHEN NEW.project_id IS NULL THEN RAISE(ABORT,'employee_memory_project_required') END;
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_project_tenant_mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_employee_tenant_mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_employee_memory_event_project_insert
BEFORE INSERT ON employee_memory_events BEGIN
 SELECT CASE WHEN NEW.project_id IS NULL THEN RAISE(ABORT,'employee_memory_event_project_required') END;
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_event_project_tenant_mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_event_employee_tenant_mismatch') END;
 SELECT CASE WHEN NEW.memory_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM employee_memories WHERE id=NEW.memory_id AND tenant_id=NEW.tenant_id AND project_id=NEW.project_id AND employee_agent_id=NEW.employee_agent_id) THEN RAISE(ABORT,'employee_memory_event_triple_mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_employee_memory_event_project_update
BEFORE UPDATE ON employee_memory_events BEGIN
 SELECT CASE WHEN NEW.project_id IS NULL THEN RAISE(ABORT,'employee_memory_event_project_required') END;
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_event_project_tenant_mismatch') END;
 SELECT CASE WHEN (SELECT tenant_id FROM agents WHERE id=NEW.employee_agent_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'employee_memory_event_employee_tenant_mismatch') END;
 SELECT CASE WHEN NEW.memory_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM employee_memories WHERE id=NEW.memory_id AND tenant_id=NEW.tenant_id AND project_id=NEW.project_id AND employee_agent_id=NEW.employee_agent_id) THEN RAISE(ABORT,'employee_memory_event_triple_mismatch') END;
END;

INSERT INTO system_settings(key,value_json,updated_at)
VALUES('global_kill_switch','{"enabled":false,"reason":"initially_inactive"}',strftime('%Y-%m-%dT%H:%M:%fZ','now'))
ON CONFLICT(key) DO NOTHING;
UPDATE agent_runtime_controls SET billing_kill_lock_enabled=1,billing_lock_reason='p0_default_deny',kill_switch_enabled=0;
INSERT INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,allowed_algorithms_json,enabled)
SELECT lower(hex(randomblob(16))),id,'owner','oq-owner-auth','oq-owner-apps','["EdDSA","RS256","ES256"]',1 FROM tenants WHERE 1
ON CONFLICT(tenant_id,session_surface) DO UPDATE SET issuer=excluded.issuer,audience=excluded.audience,allowed_algorithms_json=excluded.allowed_algorithms_json,enabled=1;
INSERT INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,allowed_algorithms_json,enabled)
SELECT lower(hex(randomblob(16))),id,'personal','oq-user-auth','oq-user-apps','["EdDSA","RS256","ES256"]',1 FROM tenants WHERE 1
ON CONFLICT(tenant_id,session_surface) DO UPDATE SET issuer=excluded.issuer,audience=excluded.audience,allowed_algorithms_json=excluded.allowed_algorithms_json,enabled=1;

CREATE UNIQUE INDEX IF NOT EXISTS idx_owner_mfa_totp_unique
 ON owner_mfa_credentials(tenant_id,user_id) WHERE credential_type='totp';
CREATE UNIQUE INDEX IF NOT EXISTS idx_owner_mfa_webauthn_unique
 ON owner_mfa_credentials(tenant_id,user_id,credential_id) WHERE credential_type='webauthn';

CREATE TABLE IF NOT EXISTS user_conversations (
 id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,title TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived','deleted')),
 project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(tenant_id,id,user_id)
);
CREATE INDEX IF NOT EXISTS idx_user_conversations_owner ON user_conversations(tenant_id,user_id,updated_at DESC);
CREATE TRIGGER IF NOT EXISTS trg_user_conversation_project_update
BEFORE UPDATE ON user_conversations
WHEN NEW.project_id IS NOT NULL BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'user_conversation_project_tenant_mismatch') END;
END;
CREATE TABLE IF NOT EXISTS user_conversation_messages (
 id TEXT PRIMARY KEY,conversation_id TEXT NOT NULL,tenant_id TEXT NOT NULL,user_id TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('user','assistant','system')),
 content_text TEXT NOT NULL CHECK(length(content_text) BETWEEN 1 AND 16000),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 FOREIGN KEY(tenant_id,conversation_id,user_id) REFERENCES user_conversations(tenant_id,id,user_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_user_conversation_messages_timeline ON user_conversation_messages(tenant_id,conversation_id,created_at);
CREATE TRIGGER IF NOT EXISTS trg_user_conversation_project_insert BEFORE INSERT ON user_conversations
WHEN NEW.project_id IS NOT NULL BEGIN
 SELECT CASE WHEN (SELECT tenant_id FROM projects WHERE id=NEW.project_id) IS NOT NEW.tenant_id THEN RAISE(ABORT,'user_conversation_project_tenant_mismatch') END;
END;

CREATE UNIQUE INDEX IF NOT EXISTS idx_repository_signed_approval_nonce
 ON repository_signed_approvals(tenant_id,nonce) WHERE nonce<>'';
CREATE TRIGGER IF NOT EXISTS trg_repository_signed_approval_nonce
AFTER INSERT ON repository_signed_approvals
WHEN NEW.nonce=''
BEGIN
 UPDATE repository_signed_approvals
 SET nonce=lower(hex(randomblob(16))),
     repo_url='https://github.com/'||NEW.repository_owner||'/'||NEW.repository_name
 WHERE id=NEW.id AND tenant_id=NEW.tenant_id;
END;
UPDATE repository_signed_approvals
 SET repo_url='https://github.com/'||repository_owner||'/'||repository_name
 WHERE repo_url IS NULL OR repo_url='';
INSERT INTO schema_migrations(version,name)
SELECT 31,'p0_security_closure'
WHERE NOT EXISTS(SELECT 1 FROM schema_migrations WHERE version=31);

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
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_timeline ON audit_logs(tenant_id,created_at DESC);
