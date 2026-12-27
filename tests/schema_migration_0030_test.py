#!/usr/bin/env python3
"""SQLite compatibility and isolation tests for migration 0030."""
from pathlib import Path
import sqlite3
import unittest

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = ROOT / "migrations" / "0030_security_trust_financial_signed_approvals.sql"

class Migration0030Tests(unittest.TestCase):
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
          CREATE TABLE agent_runtime_controls(tenant_id TEXT PRIMARY KEY,kill_switch_enabled INTEGER NOT NULL DEFAULT 0,max_parallel_agents INTEGER NOT NULL DEFAULT 3,daily_cost_limit_minor INTEGER NOT NULL DEFAULT 0,daily_cost_currency TEXT NOT NULL DEFAULT 'USD',require_approval_for_external_actions INTEGER NOT NULL DEFAULT 1,updated_by TEXT,updated_at TEXT);
          CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY,name TEXT NOT NULL);
          INSERT INTO tenants VALUES ('t1'),('t2');
          INSERT INTO users VALUES ('u1'),('u2');
          INSERT INTO tenant_memberships VALUES ('t1','u1','owner'),('t2','u2','owner');
          INSERT INTO projects VALUES ('p1','t1'),('p2','t2');
          INSERT INTO agents VALUES ('a1','t1'),('a2','t2');
          INSERT INTO approvals VALUES ('ap1','t1'),('ap2','t2');
          INSERT INTO agent_runtime_controls(tenant_id) VALUES ('t1'),('t2');
        """)
        self.db.executescript(MIGRATION.read_text(encoding="utf-8"))

    def tearDown(self):
        self.db.close()

    def test_billing_columns_are_not_added_by_security_migration(self):
        columns = {row[1] for row in self.db.execute("PRAGMA table_info(agent_runtime_controls)")}
        self.assertNotIn("billing_kill_lock_enabled", columns)
        self.assertNotIn("billing_lock_reason", columns)

    def test_auth_surfaces_have_separate_issuer_and_audience(self):
        self.db.execute("INSERT INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,created_by) VALUES ('owner','t1','owner','https://issuer.example/owner','oq-owner','u1')")
        self.db.execute("INSERT INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,created_by) VALUES ('personal','t1','personal','https://issuer.example/user','oq-user','u1')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,created_by) VALUES ('duplicate','t1','owner','https://other.example','other','u1')")

    def test_auth_policy_rejects_non_admin_actor(self):
        self.db.execute("INSERT INTO users VALUES ('u3')")
        self.db.execute("INSERT INTO tenant_memberships VALUES ('t1','u3','member')")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "auth_trust_policy_actor_forbidden"):
            self.db.execute("INSERT INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,created_by) VALUES ('bad','t1','owner','https://issuer.example','aud','u3')")

    def test_emp_023_security_role_is_seeded_least_privilege(self):
        row = self.db.execute("SELECT employee_code,role_key,policy_json FROM employee_role_catalog WHERE employee_code='EMP-023'").fetchone()
        self.assertIsNotNone(row)
        self.assertEqual(row[1], "security_engineering")
        self.assertIn('"mayApproveOwnChanges":false', row[2])
        self.assertIn('"mayChangeProduction":false', row[2])

    def signed_approval(self, approval_id='ap1', project_id='p1', employee_id='a1'):
        return self.db.execute("""INSERT INTO repository_signed_approvals
          (id,tenant_id,approval_id,project_id,employee_agent_id,repository_owner,repository_name,branch_name,commit_sha,tests_manifest_sha256,payload_sha256,signature_b64,signing_key_version,expires_at,created_by)
          VALUES ('sig1','t1',?,?,?,'sotakofficial','OQ-VARENTO','feat/test','0123456789abcdef0123456789abcdef01234567','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb','AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=','k1','2099-01-01T00:00:00Z','u1')""", (approval_id, project_id, employee_id))

    def test_signed_approval_is_bound_to_exact_repo_commit_and_test_manifest(self):
        self.signed_approval()
        row = self.db.execute("SELECT repository_owner,repository_name,branch_name,commit_sha,tests_manifest_sha256 FROM repository_signed_approvals").fetchone()
        self.assertEqual(row[0:3], ("sotakofficial","OQ-VARENTO","feat/test"))
        self.assertEqual(row[3], "0123456789abcdef0123456789abcdef01234567")
        self.assertEqual(row[4], "a"*64)

    def test_signed_approval_rejects_cross_tenant_project_or_employee(self):
        with self.assertRaisesRegex(sqlite3.IntegrityError, "signed_approval_project_tenant_mismatch"):
            self.signed_approval(project_id='p2')
        with self.assertRaisesRegex(sqlite3.IntegrityError, "signed_approval_employee_tenant_mismatch"):
            self.signed_approval(employee_id='a2')

    def test_signed_approval_binding_cannot_be_changed_after_consumption(self):
        self.signed_approval()
        self.db.execute("UPDATE repository_signed_approvals SET consumed_at='2026-12-26T00:00:00Z' WHERE id='sig1'")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "signed_approval_binding_immutable"):
            self.db.execute("UPDATE repository_signed_approvals SET branch_name='main' WHERE id='sig1'")

if __name__ == "__main__":
    unittest.main(verbosity=2)
