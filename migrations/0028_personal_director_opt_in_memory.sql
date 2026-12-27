-- Explicit, user-controlled memories for the Personal Director.
-- Only memories manually saved by the authenticated user are injected into chat context.
CREATE TABLE IF NOT EXISTS user_personal_memories (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  memory_text TEXT NOT NULL CHECK(length(memory_text) BETWEEN 3 AND 1000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_user_personal_memories_owner
  ON user_personal_memories(tenant_id,user_id,updated_at DESC);
CREATE TRIGGER IF NOT EXISTS user_personal_memories_membership_insert
BEFORE INSERT ON user_personal_memories
WHEN NOT EXISTS (
  SELECT 1 FROM tenant_memberships m
  WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.user_id
)
BEGIN
  SELECT RAISE(ABORT,'user_personal_memory_membership_mismatch');
END;
CREATE TRIGGER IF NOT EXISTS user_personal_memories_membership_update
BEFORE UPDATE OF tenant_id,user_id ON user_personal_memories
WHEN NOT EXISTS (
  SELECT 1 FROM tenant_memberships m
  WHERE m.tenant_id=NEW.tenant_id AND m.user_id=NEW.user_id
)
BEGIN
  SELECT RAISE(ABORT,'user_personal_memory_membership_mismatch');
END;
CREATE TABLE IF NOT EXISTS user_personal_memory_events (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  memory_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK(event_type IN ('created','deleted')),
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_user_personal_memory_events_owner
  ON user_personal_memory_events(tenant_id,user_id,created_at DESC);
INSERT OR IGNORE INTO schema_migrations(version,name) VALUES(28,'personal_director_opt_in_memory');
