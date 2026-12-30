import sqlite3
from pathlib import Path

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys=ON")
db.executescript("""
CREATE TABLE tenants(id TEXT PRIMARY KEY);
CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY,name TEXT NOT NULL);
CREATE TABLE audit_events(
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 actor_user_id TEXT, event_type TEXT NOT NULL, resource_type TEXT NOT NULL,
 resource_id TEXT, details_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL
);
CREATE TRIGGER audit_events_no_update BEFORE UPDATE ON audit_events BEGIN SELECT RAISE(ABORT,'audit_events_append_only'); END;
CREATE TRIGGER audit_events_no_delete BEFORE DELETE ON audit_events BEGIN SELECT RAISE(ABORT,'audit_events_append_only'); END;
INSERT INTO tenants(id) VALUES('tenant-a'),('tenant-b');
""")
db.executescript(Path("migrations/0036_phase3_training_certification_queue.sql").read_text(encoding="utf-8"))
assert db.execute("SELECT name FROM schema_migrations WHERE version=36").fetchone() == ("phase3_training_certification_queue",)

def add(queue_id, tenant, sector="strategy_governance", source_status="UNVERIFIED"):
    db.execute("""INSERT INTO tenant_training_queue(id,tenant_id,sector_key,source_ref,source_status,created_at,updated_at)
      VALUES(?,?,?,'https://www.iso.org/',?,'2026-12-30T00:00:00Z','2026-12-30T00:00:00Z')""",
      (queue_id, tenant, sector, source_status))

add("q-a", "tenant-a")
add("q-b", "tenant-b")
assert db.execute("SELECT COUNT(*) FROM tenant_training_queue WHERE tenant_id='tenant-a'").fetchone() == (1,)
assert db.execute("SELECT COUNT(*) FROM tenant_training_queue WHERE tenant_id='tenant-b'").fetchone() == (1,)
try:
    db.execute("UPDATE tenant_training_queue SET status='CERTIFIED' WHERE tenant_id='tenant-a' AND id='q-a'")
except sqlite3.IntegrityError as exc:
    assert "training_gate_transition_invalid" in str(exc) or "training_certification_gate_failed" in str(exc)
else:
    raise AssertionError("direct DRAFT -> CERTIFIED transition was accepted")

db.execute("UPDATE tenant_training_queue SET status='IN_GATE' WHERE tenant_id='tenant-a' AND id='q-a'")
try:
    db.execute("""UPDATE tenant_training_queue SET status='CERTIFIED',certification_expires_at='2027-01-30T00:00:00Z'
      WHERE tenant_id='tenant-a' AND id='q-a'""")
except sqlite3.IntegrityError as exc:
    assert "training_certification_gate_failed" in str(exc)
else:
    raise AssertionError("certification without source/review evidence was accepted")

db.execute("""UPDATE tenant_training_queue SET status='RETRY',last_reason_code='ADVERSARIAL_FAILURE'
  WHERE tenant_id='tenant-a' AND id='q-a'""")
db.execute("UPDATE tenant_training_queue SET status='DRAFT' WHERE tenant_id='tenant-a' AND id='q-a'")
assert db.execute("SELECT status FROM tenant_training_queue WHERE tenant_id='tenant-a' AND id='q-a'").fetchone() == ("DRAFT",)

add("q-c", "tenant-a", source_status="VERIFIED")
db.execute("UPDATE tenant_training_queue SET status='IN_GATE' WHERE tenant_id='tenant-a' AND id='q-c'")
db.execute("""UPDATE tenant_training_queue SET reviewer_one_result='PASS',reviewer_two_result='PASS',
  adversarial_review_result='PASS',intentional_error_suite_passed=1,
  certification_expires_at='2027-01-30T00:00:00Z' WHERE tenant_id='tenant-a' AND id='q-c'""")
db.execute("UPDATE tenant_training_queue SET status='CERTIFIED' WHERE tenant_id='tenant-a' AND id='q-c'")
assert db.execute("SELECT status FROM tenant_training_queue WHERE tenant_id='tenant-a' AND id='q-c'").fetchone() == ("CERTIFIED",)

# A newly detected official-source development invalidates a certificate and requires a new gate cycle.
db.execute("""UPDATE tenant_training_queue SET status='RETRY',last_reason_code='NEW_DEVELOPMENT_DETECTED',
  development_ref='https://www.iso.org/',updated_at='2026-12-31T00:00:00Z'
  WHERE tenant_id='tenant-a' AND id='q-c'""")
assert db.execute("SELECT status FROM tenant_training_queue WHERE tenant_id='tenant-a' AND id='q-c'").fetchone() == ("RETRY",)

audit_count = db.execute("SELECT COUNT(*) FROM audit_events WHERE tenant_id='tenant-a'").fetchone()[0]
assert audit_count >= 5
try:
    db.execute("UPDATE audit_events SET details_json='{}' WHERE tenant_id='tenant-a'")
except sqlite3.IntegrityError as exc:
    assert "audit_events_append_only" in str(exc)
else:
    raise AssertionError("training audit rows were mutable")
assert db.execute("SELECT COUNT(*) FROM tenant_training_queue WHERE tenant_id='tenant-b'").fetchone() == (1,)
print("Phase 3 training queue migration acceptance checks passed.")
