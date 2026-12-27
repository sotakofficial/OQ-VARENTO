-- Personal Director task ownership is separate from owner workforce tasks.
CREATE TABLE IF NOT EXISTS user_personal_tasks (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  conversation_id TEXT REFERENCES conversations(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 3 AND 160),
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','completed','cancelled')),
  priority INTEGER NOT NULL DEFAULT 3 CHECK(priority BETWEEN 1 AND 5),
  due_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_user_personal_tasks_owner_status
  ON user_personal_tasks(tenant_id,user_id,status,updated_at DESC);
CREATE TABLE IF NOT EXISTS user_personal_task_events (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL REFERENCES user_personal_tasks(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK(event_type IN ('created','status_changed')),
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_user_personal_task_events_owner
  ON user_personal_task_events(tenant_id,user_id,task_id,created_at DESC);

INSERT OR IGNORE INTO schema_migrations(version,name)
VALUES(24,'personal_director_tasks');
