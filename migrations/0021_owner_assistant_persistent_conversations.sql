-- Persistent, tenant-isolated owner assistant conversations.
CREATE TABLE IF NOT EXISTS owner_assistant_conversations (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'محادثة جديدة',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(id,tenant_id,owner_user_id)
);
CREATE INDEX IF NOT EXISTS idx_owner_assistant_conversations_owner
  ON owner_assistant_conversations(tenant_id,owner_user_id,updated_at DESC);
CREATE TABLE IF NOT EXISTS owner_assistant_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('user','assistant')),
  content_text TEXT NOT NULL CHECK(length(content_text) BETWEEN 1 AND 12000),
  model TEXT,
  input_tokens INTEGER NOT NULL DEFAULT 0 CHECK(input_tokens>=0),
  output_tokens INTEGER NOT NULL DEFAULT 0 CHECK(output_tokens>=0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY(conversation_id,tenant_id,owner_user_id)
    REFERENCES owner_assistant_conversations(id,tenant_id,owner_user_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_owner_assistant_messages_timeline
  ON owner_assistant_messages(conversation_id,created_at);
CREATE TRIGGER IF NOT EXISTS trg_owner_assistant_message_scope
BEFORE INSERT ON owner_assistant_messages
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM owner_assistant_conversations c
    WHERE c.id=NEW.conversation_id AND c.tenant_id=NEW.tenant_id AND c.owner_user_id=NEW.owner_user_id
  ) THEN RAISE(ABORT,'owner_assistant_message_scope_mismatch') END;
END;
INSERT INTO schema_migrations(version,name)
SELECT 21,'owner_assistant_persistent_conversations'
WHERE NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=21);
