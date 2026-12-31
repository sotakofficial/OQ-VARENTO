#!/usr/bin/env python3
"""Compatibility tests for P0 migration 0032 against the already-deployed schema shape."""
from pathlib import Path
import json
import sqlite3
import unittest

ROOT = Path(__file__).resolve().parents[1]
MIGRATION_32 = ROOT / "migrations" / "0032_p0_runtime_schema_compatibility_and_kill_state.sql"


class Migration0032Tests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys=ON")
        self.db.executescript("""
          CREATE TABLE tenants(id TEXT PRIMARY KEY);
          CREATE TABLE users(id TEXT PRIMARY KEY);
          CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY,name TEXT NOT NULL);
          CREATE TABLE system_settings(key TEXT PRIMARY KEY,value_json TEXT NOT NULL,updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
          CREATE TABLE auth_trust_policies(
            id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, session_surface TEXT NOT NULL,
            issuer TEXT NOT NULL, audience TEXT NOT NULL, allowed_algorithms_json TEXT NOT NULL,
            max_token_age_seconds INTEGER NOT NULL DEFAULT 900,
            clock_skew_seconds INTEGER NOT NULL DEFAULT 60,
            enabled INTEGER NOT NULL DEFAULT 0,
            UNIQUE(tenant_id,session_surface)
          );
          CREATE TABLE repository_signed_approvals(
            id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, approval_id TEXT NOT NULL,
            project_id TEXT NOT NULL, employee_agent_id TEXT NOT NULL,
            repository_owner TEXT NOT NULL, repository_name TEXT NOT NULL, repo_url TEXT,
            branch_name TEXT NOT NULL, commit_sha TEXT NOT NULL,
            payload_sha256 TEXT NOT NULL, signature_b64 TEXT NOT NULL,
            signing_key_version TEXT NOT NULL, expires_at TEXT NOT NULL,
            consumed_at TEXT, nonce TEXT NOT NULL DEFAULT '', used_at TEXT
          );
          CREATE TABLE audit_logs(
            id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, actor_user_id TEXT NOT NULL,
            event_type TEXT NOT NULL, resource_type TEXT NOT NULL, resource_id TEXT,
            details_json TEXT NOT NULL DEFAULT '{}'
          );
          CREATE TABLE projects(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL);
          CREATE TABLE agents(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL);
          CREATE TABLE manager_assignments(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,project_id TEXT NOT NULL,employee_agent_id TEXT,status TEXT NOT NULL);
          CREATE TABLE employee_memories(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,project_id TEXT,employee_agent_id TEXT NOT NULL);
          CREATE TABLE employee_memory_events(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,project_id TEXT,employee_agent_id TEXT,memory_id TEXT);
          CREATE TABLE project_workspaces(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,project_id TEXT NOT NULL);
          CREATE TABLE project_environments(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,project_id TEXT NOT NULL);
          CREATE TABLE project_repository_connections(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,project_id TEXT NOT NULL);
          CREATE TABLE tasks(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,project_id TEXT,agent_id TEXT);
          CREATE TABLE agent_runs(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,agent_id TEXT NOT NULL,task_id TEXT);
          CREATE TABLE agent_jobs(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,task_id TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'queued');
          CREATE TABLE agent_runtime_controls(tenant_id TEXT PRIMARY KEY,kill_switch_enabled INTEGER NOT NULL DEFAULT 0);
          CREATE TABLE agent_job_events(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,job_id TEXT NOT NULL);
          -- Simulate deployed legacy objects whose names would collide.
          CREATE UNIQUE INDEX idx_repository_signed_approval_nonce ON repository_signed_approvals(tenant_id,nonce) WHERE nonce IS NOT NULL;
          CREATE TRIGGER trg_repository_signed_approval_nonce_insert BEFORE INSERT ON repository_signed_approvals
            WHEN NEW.nonce IS NULL OR length(NEW.nonce)<32 BEGIN SELECT RAISE(ABORT,'legacy_nonce_guard'); END;
          CREATE TRIGGER trg_repository_signed_approval_immutable_binding BEFORE UPDATE OF commit_sha ON repository_signed_approvals
            WHEN OLD.used_at IS NOT NULL OR OLD.consumed_at IS NOT NULL BEGIN SELECT RAISE(ABORT,'legacy_binding_guard'); END;
          INSERT INTO tenants VALUES('tenant-a'),('tenant-b');
          INSERT INTO users VALUES('owner-a');
          INSERT INTO projects VALUES('project-a','tenant-a'),('project-b','tenant-b');
          INSERT INTO agents VALUES('employee-a','tenant-a'),('employee-b','tenant-b');
          INSERT INTO manager_assignments VALUES('assignment-a','tenant-a','project-a','employee-a','queued');
          INSERT INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,allowed_algorithms_json,enabled)
            VALUES('trust-owner','tenant-a','owner','oq-owner-auth','oq-owner-apps','["EdDSA","RS256"]',1);
          INSERT INTO auth_trust_policies(id,tenant_id,session_surface,issuer,audience,allowed_algorithms_json,enabled)
            VALUES('trust-user','tenant-a','personal','oq-user-auth','oq-user-apps','["EdDSA","RS256"]',1);
          INSERT INTO system_settings(key,value_json) VALUES('billing_policy','{"mode":"paid","paid_services_allowed":true,"automatic_upgrades_allowed":true}');
        """)
        self.db.executescript(MIGRATION_32.read_text(encoding="utf-8"))

    def tearDown(self):
        self.db.close()

    def test_existing_auth_trust_policies_keep_enabled_and_reject_symmetric_algorithms(self):
        rows = self.db.execute("SELECT session_surface,allowed_algorithms_json,enabled FROM auth_trust_policies ORDER BY session_surface").fetchall()
        self.assertEqual(len(rows), 4)
        self.assertEqual({surface for surface, _, _ in rows}, {"owner", "personal"})
        for surface, algorithms_json, enabled in rows:
            self.assertEqual(enabled, 1)
            algorithms = json.loads(algorithms_json)
            self.assertTrue(algorithms)
            self.assertTrue(set(algorithms).issubset({"EdDSA", "RS256", "ES256"}))
            self.assertNotIn("HS256", algorithms)
        with self.assertRaisesRegex(sqlite3.IntegrityError, "auth_trust_asymmetric_algorithms_only"):
            self.db.execute("""INSERT INTO auth_trust_policies
              (id,tenant_id,session_surface,issuer,audience,allowed_algorithms_json,enabled)
              VALUES ('bad-alg','tenant-b','owner','oq-owner-auth','oq-owner-apps','["HS256"]',1)""")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "auth_trust_asymmetric_algorithms_only"):
            self.db.execute("UPDATE auth_trust_policies SET allowed_algorithms_json='[\"HS256\"]' WHERE id='trust-owner'")

    def test_missing_runtime_tables_are_created_and_kill_state_defaults_off(self):
        self.assertEqual(self.db.execute("SELECT active FROM global_kill_state WHERE id=1").fetchone()[0], 0)
        names = {row[0] for row in self.db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        self.assertIn("owner_step_up_challenges", names)

    def test_billing_policy_is_not_modified_by_runtime_migration(self):
        row = self.db.execute("SELECT value_json FROM system_settings WHERE key='billing_policy'").fetchone()
        self.assertEqual(
            json.loads(row[0]),
            {"mode": "paid", "paid_services_allowed": True, "automatic_upgrades_allowed": True},
        )

    def test_nonce_generation_commit_sha_validation_and_immutable_bindings(self):
        values = ("sig1","tenant-a","approval-a","project-a","employee-a","owner","repo","main",
                  "a" * 40,"b" * 64,"A" * 44,"v1","2099-01-01T00:00:00Z","short")
        self.db.execute("""INSERT INTO repository_signed_approvals
          (id,tenant_id,approval_id,project_id,employee_agent_id,repository_owner,repository_name,branch_name,commit_sha,payload_sha256,signature_b64,signing_key_version,expires_at,nonce)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""", values)
        nonce = self.db.execute("SELECT nonce FROM repository_signed_approvals WHERE id='sig1'").fetchone()[0]
        self.assertEqual(len(nonce), 48)

        for commit_sha in ("a" * 40, "b" * 64):
            self.db.execute("""INSERT INTO repository_signed_approvals
              (id,tenant_id,approval_id,project_id,employee_agent_id,repository_owner,repository_name,branch_name,commit_sha,payload_sha256,signature_b64,signing_key_version,expires_at)
              VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
              ("sig-" + str(len(commit_sha)), "tenant-a", "approval", "project-a", "employee-a",
               "owner", "repo", "main", commit_sha, "c" * 64, "A" * 44, "v1", "2099-01-01T00:00:00Z"))

        for invalid_sha in ("a" * 39, "a" * 65, "g" * 40):
            with self.assertRaisesRegex(sqlite3.IntegrityError, "signed_approval_commit_sha_invalid"):
                self.db.execute("""INSERT INTO repository_signed_approvals
                  (id,tenant_id,approval_id,project_id,employee_agent_id,repository_owner,repository_name,branch_name,commit_sha,payload_sha256,signature_b64,signing_key_version,expires_at)
                  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                  ("invalid-" + str(len(invalid_sha)) + invalid_sha[0], "tenant-a", "approval", "project-a", "employee-a",
                   "owner", "repo", "main", invalid_sha, "c" * 64, "A" * 44, "v1", "2099-01-01T00:00:00Z"))

        self.db.execute("INSERT INTO audit_logs(id,tenant_id,actor_user_id,event_type,resource_type,details_json) VALUES('log1','tenant-a','owner-a','test','system','{}')")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "audit_logs_are_append_only"):
            self.db.execute("UPDATE audit_logs SET details_json='{}' WHERE id='log1'")

        self.db.execute("UPDATE repository_signed_approvals SET used_at='2099-01-01T00:00:00Z',consumed_at='2099-01-01T00:00:00Z' WHERE id='sig1'")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "signed_approval_binding_immutable_after_consumption"):
            self.db.execute("UPDATE repository_signed_approvals SET commit_sha=? WHERE id='sig1'", ("d" * 40,))

    def test_legacy_nonce_and_binding_objects_are_reconciled(self):
        names = {row[0] for row in self.db.execute("SELECT name FROM sqlite_master WHERE type='trigger'")}
        self.assertIn("trg_repository_signed_approval_immutable_binding", names)
        self.assertNotIn("trg_repository_signed_approval_nonce_insert", names)
        index_sql = self.db.execute("SELECT sql FROM sqlite_master WHERE type='index' AND name='idx_repository_signed_approval_nonce'").fetchone()[0]
        self.assertIn("length(nonce)>=32", index_sql.replace(" ", ""))

    def test_global_and_tenant_kill_switches_are_independent_hard_stops(self):
        self.db.execute("INSERT INTO agent_runtime_controls(tenant_id,kill_switch_enabled) VALUES('tenant-a',0)")
        self.db.execute("INSERT INTO tasks(id,tenant_id,project_id,agent_id) VALUES('task-a','tenant-a','project-a','employee-a')")
        self.db.execute("INSERT INTO agent_jobs(id,tenant_id,task_id,status) VALUES('job-a','tenant-a','task-a','queued')")
        self.db.execute("UPDATE global_kill_state SET active=1 WHERE id=1")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "effective_runtime_kill_switch_active"):
            self.db.execute("UPDATE agent_jobs SET status='running' WHERE id='job-a'")
        self.db.execute("UPDATE global_kill_state SET active=0 WHERE id=1")
        self.db.execute("UPDATE agent_runtime_controls SET kill_switch_enabled=1 WHERE tenant_id='tenant-a'")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "effective_runtime_kill_switch_active"):
            self.db.execute("UPDATE agent_jobs SET status='running' WHERE id='job-a'")
        self.db.execute("INSERT INTO agent_runtime_controls(tenant_id,kill_switch_enabled) VALUES('tenant-b',0)")
        self.db.execute("INSERT INTO tasks(id,tenant_id,project_id,agent_id) VALUES('task-b','tenant-b','project-b','employee-b')")
        self.db.execute("INSERT INTO manager_assignments(id,tenant_id,project_id,employee_agent_id,status) VALUES('assignment-b','tenant-b','project-b','employee-b','queued')")
        self.db.execute("INSERT INTO agent_jobs(id,tenant_id,task_id,status) VALUES('job-b','tenant-b','task-b','queued')")
        self.db.execute("UPDATE agent_jobs SET status='running' WHERE id='job-b'")

    def test_migration_is_safe_to_apply_twice(self):
        sql = MIGRATION_32.read_text(encoding="utf-8")
        self.db.executescript(sql)
        self.db.executescript(sql)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM global_kill_state").fetchone()[0], 1)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM schema_migrations WHERE version=32").fetchone()[0], 1)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM sqlite_master WHERE type='trigger' AND name IN ('trg_employee_memory_record_scope_insert','trg_employee_memory_record_scope_update')").fetchone()[0], 2)

    def test_memory_and_assignment_writes_require_the_same_tenant_project_employee(self):
        self.db.execute("INSERT INTO employee_memories(id,tenant_id,project_id,employee_agent_id) VALUES('memory-ok','tenant-a','project-a','employee-a')")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "employee_memory_record_triple_scope_mismatch"):
            self.db.execute("INSERT INTO employee_memories(id,tenant_id,project_id,employee_agent_id) VALUES('memory-cross','tenant-a','project-a','employee-b')")
        self.db.execute("INSERT INTO employee_memory_events(id,tenant_id,project_id,employee_agent_id) VALUES('mem-ok','tenant-a','project-a','employee-a')")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "employee_memory_triple_scope_mismatch"):
            self.db.execute("INSERT INTO employee_memory_events(id,tenant_id,project_id,employee_agent_id) VALUES('mem-cross','tenant-a','project-a','employee-b')")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "manager_assignment_scope_mismatch"):
            self.db.execute("INSERT INTO manager_assignments(id,tenant_id,project_id,employee_agent_id,status) VALUES('assignment-cross','tenant-a','project-b','employee-a','queued')")

    def test_employee_memory_records_require_the_same_tenant_project_employee(self):
        self.db.execute("INSERT INTO employee_memories(id,tenant_id,project_id,employee_agent_id) VALUES('memory-ok','tenant-a','project-a','employee-a')")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "employee_memory_record_triple_scope_mismatch"):
            self.db.execute("INSERT INTO employee_memories(id,tenant_id,project_id,employee_agent_id) VALUES('memory-cross','tenant-a','project-a','employee-b')")

    def test_project_resources_cannot_cross_tenant_project_bindings(self):
        with self.assertRaisesRegex(sqlite3.IntegrityError, "project_workspace_scope_mismatch"):
            self.db.execute("INSERT INTO project_workspaces(id,tenant_id,project_id) VALUES('workspace-cross','tenant-a','project-b')")

    def test_consumed_signed_approval_payload_cannot_be_mutated(self):
        self.db.execute("""INSERT INTO repository_signed_approvals
          (id,tenant_id,approval_id,project_id,employee_agent_id,repository_owner,repository_name,repo_url,branch_name,commit_sha,payload_sha256,signature_b64,signing_key_version,expires_at,nonce)
          VALUES ('sig-used','tenant-a','approval-used','project-a','employee-a','owner','repo','https://github.com/owner/repo','main',?, ?, ?, 'v1','2099-01-01T00:00:00Z',?)""",
          ("a" * 40, "b" * 64, "A" * 44, "n" * 32))
        self.db.execute("UPDATE repository_signed_approvals SET used_at='2026-12-26T00:00:00Z',consumed_at='2026-12-26T00:00:00Z' WHERE id='sig-used'")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "signed_approval_binding_immutable_after_consumption"):
            self.db.execute("UPDATE repository_signed_approvals SET commit_sha=? WHERE id='sig-used'", ("c" * 40,))


if __name__ == "__main__":
    unittest.main(verbosity=2)
