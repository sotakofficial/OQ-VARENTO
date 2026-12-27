import pathlib
import sqlite3
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
MIGRATION = ROOT / "migrations" / "0034_append_only_security_evidence_and_channel_gate_audit.sql"
ZERO = "0" * 64


class AppendOnlySecurityEvidenceMigrationTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys=ON")
        self.db.executescript("""
          CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, name TEXT);
          CREATE TABLE tenants(id TEXT PRIMARY KEY);
          CREATE TABLE projects(id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id));
          CREATE TABLE agents(id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id));
          CREATE TABLE users(id TEXT PRIMARY KEY);
          INSERT INTO tenants VALUES('tenant-a'),('tenant-b');
          INSERT INTO projects VALUES('project-a','tenant-a'),('project-b','tenant-b');
          INSERT INTO agents VALUES('employee-a','tenant-a'),('employee-b','tenant-b');
          INSERT INTO users VALUES('reviewer-a'),('reviewer-b');
        """)
        self.db.executescript(MIGRATION.read_text(encoding="utf-8"))

    def tearDown(self):
        self.db.close()

    def insert_evidence(self, sequence, previous_hash, record_hash, event_id):
        sql = """
          INSERT INTO honeypot_evidence_ledger
            (tenant_id,project_id,employee_agent_id,sequence,event_id,actor_id,observed_at,
             signal_type,evidence_digest,previous_hash,record_hash)
          SELECT 'tenant-a','project-a','employee-a',?,?, 'SEC-HONEYPOT-001',
                 '2026-12-28T00:00:00.000Z','credential_probe',?,?,?
          WHERE ? = COALESCE((
            SELECT MAX(sequence)+1 FROM honeypot_evidence_ledger
            WHERE tenant_id='tenant-a' AND project_id='project-a' AND employee_agent_id='employee-a'
          ),1)
          AND ? = COALESCE((
            SELECT record_hash FROM honeypot_evidence_ledger
            WHERE tenant_id='tenant-a' AND project_id='project-a' AND employee_agent_id='employee-a'
            ORDER BY sequence DESC LIMIT 1
          ),?)
        """
        cur = self.db.execute(sql, (
            sequence, event_id, "a" * 64, previous_hash, record_hash,
            sequence, previous_hash, ZERO
        ))
        return cur.rowcount

    def test_compare_and_append_is_atomic_and_scope_bound(self):
        first_hash = "1" * 64
        self.assertEqual(self.insert_evidence(1, ZERO, first_hash, "event-1"), 1)
        self.assertEqual(self.insert_evidence(2, first_hash, "2" * 64, "event-2"), 1)
        self.assertEqual(self.insert_evidence(3, ZERO, "3" * 64, "stale"), 0)
        self.assertEqual(self.insert_evidence(4, "2" * 64, "4" * 64, "wrong-sequence"), 0)
        count = self.db.execute("SELECT COUNT(*) FROM honeypot_evidence_ledger").fetchone()[0]
        self.assertEqual(count, 2)
        with self.assertRaisesRegex(sqlite3.IntegrityError, "honeypot_employee_scope_mismatch"):
            self.db.execute("""
              INSERT INTO honeypot_evidence_ledger
                (tenant_id,project_id,employee_agent_id,sequence,event_id,actor_id,observed_at,
                 signal_type,evidence_digest,previous_hash,record_hash)
              VALUES('tenant-a','project-a','employee-b',3,'cross','SEC-HONEYPOT-001',
                     '2026-12-28T00:00:00Z','probe',?,?,?)
            """, ("a"*64, ZERO, "5"*64))

    def test_honeypot_rows_cannot_be_updated_or_deleted(self):
        self.insert_evidence(1, ZERO, "1"*64, "event-1")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "honeypot_evidence_is_append_only"):
            self.db.execute("UPDATE honeypot_evidence_ledger SET signal_type='changed'")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "honeypot_evidence_is_append_only"):
            self.db.execute("DELETE FROM honeypot_evidence_ledger")

    def test_channel_gate_audit_requires_independent_reviewers_and_is_immutable(self):
        values = (
            "audit-row-1","audit:one","tenant-a","project-a","employee-a","publish","PASS",
            "reviewer-a","session-a","reviewer-b","session-b","[]"
        )
        self.db.execute("""
          INSERT INTO channel_gate_review_audit
            (id,audit_ref,tenant_id,project_id,employee_agent_id,action,gate_status,
             primary_reviewer_user_id,primary_reviewer_session_id,secondary_reviewer_user_id,
             secondary_reviewer_session_id,reason_codes_json)
          VALUES(?,?,?,?,?,?,?,?,?,?,?,?)
        """, values)
        with self.assertRaisesRegex(sqlite3.IntegrityError, "channel_gate_audit_is_append_only"):
            self.db.execute("UPDATE channel_gate_review_audit SET gate_status='HOLD'")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "channel_gate_audit_is_append_only"):
            self.db.execute("DELETE FROM channel_gate_review_audit")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("""
              INSERT INTO channel_gate_review_audit
                (id,audit_ref,tenant_id,project_id,employee_agent_id,action,gate_status,
                 primary_reviewer_user_id,primary_reviewer_session_id,secondary_reviewer_user_id,
                 secondary_reviewer_session_id,reason_codes_json)
              VALUES('audit-row-2','audit:two','tenant-a','project-a','employee-a','publish','PASS',
                     'reviewer-a','same-session','reviewer-b','same-session','[]')
            """)

    def test_migration_ledger_is_recorded_once(self):
        self.assertEqual(self.db.execute("SELECT name FROM schema_migrations WHERE version=34").fetchone()[0],
                         "append_only_security_evidence_and_channel_gate_audit")
        self.db.executescript(MIGRATION.read_text(encoding="utf-8"))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM schema_migrations WHERE version=34").fetchone()[0], 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
