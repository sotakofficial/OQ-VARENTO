#!/usr/bin/env python3
"""SQLite compatibility tests for P0 migration 0031."""
from pathlib import Path
import sqlite3
import unittest

ROOT = Path(__file__).resolve().parents[1]
MIGRATION_30 = ROOT / "migrations" / "0030_security_trust_financial_signed_approvals.sql"
MIGRATION_31 = ROOT / "migrations" / "0031_p0_server_auth_mfa_global_kill_and_signed_approval_replay.sql"

class Migration0031Tests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys=ON")
        self.db.executescript("""
          CREATE TABLE tenants(id TEXT PRIMARY KEY);
          CREATE TABLE users(id TEXT PRIMARY KEY);
          CREATE TABLE tenant_memberships(tenant_id TEXT NOT NULL,user_id TEXT NOT NULL,role TEXT NOT NULL,PRIMARY KEY(tenant_id,user_id));
          CREATE TABLE projects(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL);
          CREATE TABLE agents(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL);
          CREATE TABLE approvals(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL);
          CREATE TABLE auth_sessions(id TEXT PRIMARY KEY,user_id TEXT,tenant_id TEXT);
          CREATE TABLE agent_runtime_controls(tenant_id TEXT PRIMARY KEY,kill_switch_enabled INTEGER NOT NULL DEFAULT 0,max_parallel_agents INTEGER NOT NULL DEFAULT 3,daily_cost_limit_minor INTEGER NOT NULL DEFAULT 0,daily_cost_currency TEXT NOT NULL DEFAULT 'USD',require_approval_for_external_actions INTEGER NOT NULL DEFAULT 1,updated_by TEXT,updated_at TEXT);
          CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY,name TEXT NOT NULL);
          INSERT INTO tenants VALUES ('t1'),('t2');
          INSERT INTO users VALUES ('u1'),('u2');
          INSERT INTO tenant_memberships VALUES ('t1','u1','owner'),('t2','u2','owner');
          INSERT INTO projects VALUES ('p1','t1'),('p2','t2');
          INSERT INTO agents VALUES ('a1','t1'),('a2','t2');
          INSERT INTO approvals VALUES ('ap1','t1'),('ap2','t2'),('ap3','t1');
          INSERT INTO auth_sessions VALUES ('s1','u1','t1'),('s2','u2','t2');
          INSERT INTO agent_runtime_controls(tenant_id) VALUES ('t1'),('t2');
        """)
        self.db.executescript(MIGRATION_30.read_text(encoding="utf-8"))
        self.db.execute("""INSERT INTO repository_signed_approvals
          (id,tenant_id,approval_id,project_id,employee_agent_id,repository_owner,repository_name,branch_name,commit_sha,tests_manifest_sha256,payload_sha256,signature_b64,signing_key_version,expires_at,created_by)
          VALUES ('sig1','t1','ap1','p1','a1','sotakofficial','OQ-VARENTO','feat/p0','0123456789abcdef0123456789abcdef01234567',
          'a' || printf('%063d',0),'b' || printf('%063d',0),'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=','v1','2099-01-01T00:00:00Z','u1')""")
        self.db.executescript(MIGRATION_31.read_text(encoding="utf-8"))

    def tearDown(self):
        self.db.close()

    def test_signed_approval_gets_nonce_and_used_at_columns(self):
        columns = {row[1] for row in self.db.execute("PRAGMA table_info(repository_signed_approvals)")}
        self.assertIn("nonce", columns)
        self.assertIn("used_at", columns)
        nonce, used_at = self.db.execute("SELECT nonce,used_at FROM repository_signed_approvals WHERE id='sig1'").fetchone()
        self.assertGreaterEqual(len(nonce), 32)
        self.assertIsNone(used_at)

    def test_nonce_is_unique_per_tenant(self):
        row = self.db.execute("SELECT nonce FROM repository_signed_approvals WHERE id='sig1'").fetchone()
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("""INSERT INTO repository_signed_approvals
              (id,tenant_id,approval_id,project_id,employee_agent_id,repository_owner,repository_name,branch_name,commit_sha,tests_manifest_sha256,payload_sha256,signature_b64,signing_key_version,expires_at,created_by,nonce)
              VALUES ('sig2','t1','ap3','p1','a1','sotakofficial','OQ-VARENTO','feat/p0','1123456789abcdef0123456789abcdef01234567',
              'c' || printf('%063d',0),'d' || printf('%063d',0),'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=','v1','2099-01-01T00:00:00Z','u1',?)""", row)

    def test_owner_trust_policy_is_seeded_and_enabled_for_exact_issuer_audience(self):
        rows = self.db.execute("SELECT tenant_id,issuer,audience,allowed_algorithms_json,enabled FROM auth_trust_policies WHERE session_surface='owner' ORDER BY tenant_id").fetchall()
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0][1:4], ("oq-owner-auth","oq-owner-apps",'["HS256"]'))
        self.assertEqual(rows[0][4], 1)

    def test_mfa_credentials_are_disabled_until_confirmed(self):
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM owner_mfa_credentials WHERE enabled=1").fetchone()[0], 0)
        self.assertIn("last_used_counter", {row[1] for row in self.db.execute("PRAGMA table_info(owner_mfa_credentials)")})

    def test_global_kill_state_defaults_inactive_and_audit_is_durable(self):
        self.assertEqual(self.db.execute("SELECT active FROM global_kill_state WHERE id=1").fetchone()[0], 0)
        self.db.execute("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,details_json) VALUES('log1','t1','u1','test','system','{}')")
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM audit_logs WHERE tenant_id='t1'").fetchone()[0], 1)

    def test_audit_logs_are_append_only(self):
        self.db.execute("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,details_json) VALUES('log2','t1','u1','test','system','{}')")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "audit_logs_are_append_only"):
            self.db.execute("UPDATE audit_logs SET details_json='{}' WHERE id='log2'")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "audit_logs_are_append_only"):
            self.db.execute("DELETE FROM audit_logs WHERE id='log2'")

    def test_new_signed_approvals_require_nonce_and_exact_40_character_commit(self):
        with self.assertRaisesRegex(sqlite3.IntegrityError, "signed_approval_nonce_and_full_commit_required"):
            self.db.execute("""INSERT INTO repository_signed_approvals
              (id,tenant_id,approval_id,project_id,employee_agent_id,repository_owner,repository_name,branch_name,commit_sha,tests_manifest_sha256,payload_sha256,signature_b64,signing_key_version,expires_at,created_by)
              VALUES ('sig-no-nonce','t1','ap3','p1','a1','sotakofficial','OQ-VARENTO','feat/p0','0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
              'c' || printf('%063d',0),'d' || printf('%063d',0),'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=','v1','2099-01-01T00:00:00Z','u1')""")

if __name__ == "__main__":
    unittest.main(verbosity=2)
