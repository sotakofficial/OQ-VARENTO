#!/usr/bin/env python3
"""Isolated dry-run of migrations 21-34 on a schema-only Production state-20 fixture.

The fixture contains Production DDL and migration-ledger metadata only. It deliberately
contains no Production rows, credentials, sessions, or business data. Synthetic tenant
rows are added in memory to exercise real INSERT/UPDATE and FK behavior.
"""
from pathlib import Path
import json
import sqlite3
import unittest
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from d1_migration_preflight import (
    table_columns as columns,
    ensure_approval_consumed_column,
    prepare_memory_project_scope,
)

FIXTURE = ROOT / "tests" / "fixtures" / "production-state20-schema-only.sql"
MIGRATIONS = [
    (21, "0021_owner_assistant_persistent_conversations.sql"),
    (22, "0022_owner_directives_for_managers_and_agents.sql"),
    (23, "0023_project_scoped_github_execution_targets.sql"),
    (24, "0024_personal_director_tasks.sql"),
    (25, "0025_repository_write_approval_consumption.sql"),
    (26, "0026_backfill_legacy_agent_jobs_and_activate_specialists.sql"),
    (27, "0027_backfill_task_descriptions_from_assignments.sql"),
    (28, "0028_personal_director_opt_in_memory.sql"),
    (29, "0029_unified_platform_domain_schema.sql"),
    (30, "0030_security_trust_financial_signed_approvals.sql"),
    (31, "0031_p0_server_auth_mfa_global_kill_and_signed_approval_replay.sql"),
    (32, "0032_p0_runtime_schema_compatibility_and_kill_state.sql"),
    (33, "0033_public_seo_pages.sql"),
    (34, "0034_append_only_security_evidence_and_channel_gate_audit.sql"),
]


def apply_chain(db):
    for version, filename in MIGRATIONS:
        already = db.execute(
            "SELECT 1 FROM schema_migrations WHERE version=?", (version,)
        ).fetchone()
        if already:
            continue
        if version == 25:
            ensure_approval_consumed_column(db)
        if version == 32:
            prepare_memory_project_scope(db)
        db.executescript((ROOT / "migrations" / filename).read_text(encoding="utf-8"))


class State20MigrationDryRunTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys=ON")
        self.db.executescript(FIXTURE.read_text(encoding="utf-8"))

        # Verify the fixture preserves the real ledger, including the intentional 14/15 gaps.
        baseline = [row[0] for row in self.db.execute(
            "SELECT version FROM schema_migrations ORDER BY version"
        )]
        self.assertEqual(baseline, list(range(1, 14)) + [16, 17, 18, 19, 20])

        self.db.executemany(
            "INSERT INTO tenants(id,name,tenant_type) VALUES(?,?,?)",
            [("tenant-a", "Tenant A", "organization"),
             ("tenant-b", "Tenant B", "organization")],
        )
        self.db.executemany(
            "INSERT INTO users(id,email,display_name,status) VALUES(?,?,?,'active')",
            [("owner-a", "owner-a@example.invalid", "Owner A"),
             ("owner-b", "owner-b@example.invalid", "Owner B")],
        )
        self.db.executemany(
            "INSERT INTO tenant_memberships(tenant_id,user_id,role) VALUES(?,?,?)",
            [("tenant-a", "owner-a", "owner"),
             ("tenant-b", "owner-b", "owner")],
        )
        self.db.executemany(
            "INSERT INTO projects(id,tenant_id,name) VALUES(?,?,?)",
            [("project-a", "tenant-a", "Project A"),
             ("project-b", "tenant-b", "Project B"),
             ("project-c", "tenant-a", "Project C")],
        )
        self.db.executemany(
            "INSERT INTO agents(id,tenant_id,name,role,status) VALUES(?,?,?,'software_engineering','active')",
            [("employee-a", "tenant-a", "Employee A"),
             ("employee-b", "tenant-b", "Employee B")],
        )
        self.db.executemany(
            "INSERT INTO ai_managers(id,tenant_id,display_name,status) VALUES(?,?,?,'active')",
            [("manager-a", "tenant-a", "Manager A"),
             ("manager-b", "tenant-b", "Manager B")],
        )
        self.db.executemany(
            "INSERT INTO manager_project_access(id,tenant_id,manager_id,project_id,granted_by,access_level) VALUES(?,?,?,?,?,'work')",
            [("access-a", "tenant-a", "manager-a", "project-a", "owner-a"),
             ("access-b", "tenant-b", "manager-b", "project-b", "owner-b"),
             ("access-c", "tenant-a", "manager-a", "project-c", "owner-a")],
        )
        self.db.execute("""
          INSERT INTO tasks(id,tenant_id,project_id,agent_id,title,description,status,priority)
          VALUES('task-a','tenant-a','project-a','employee-a','Task A','', 'queued',3)
        """)
        self.db.execute("""
          INSERT INTO manager_assignments
            (id,tenant_id,manager_id,project_id,task_id,employee_agent_id,instructions,status)
          VALUES('assignment-a','tenant-a','manager-a','project-a','task-a','employee-a',
                 'Manager-approved task instructions for state-20 dry-run','queued')
        """)
        self.db.execute("""
          INSERT INTO manager_assignments
            (id,tenant_id,manager_id,project_id,employee_agent_id,instructions,status)
          VALUES('assignment-c','tenant-a','manager-a','project-c','employee-a',
                 'Second project assignment for event-link scope test','queued')
        """)
        self.db.execute(
            "INSERT INTO agent_runtime_controls(tenant_id) VALUES('tenant-a')"
        )
        self.db.execute("""
          INSERT INTO system_settings(key,value_json)
          VALUES('billing_policy',?)
        """, ('{"mode":"free-only","paid_services_allowed":false,"automatic_upgrades_allowed":false}',))
        apply_chain(self.db)

    def tearDown(self):
        self.db.close()

    def test_full_chain_records_21_through_34_without_fabricating_14_or_15(self):
        versions = {row[0] for row in self.db.execute(
            "SELECT version FROM schema_migrations"
        )}
        self.assertTrue(set(range(21, 35)).issubset(versions))
        self.assertNotIn(14, versions)
        self.assertNotIn(15, versions)

    def test_25_column_preflight_is_idempotent(self):
        ensure_approval_consumed_column(self.db)
        ensure_approval_consumed_column(self.db)
        self.assertIn("consumed_at", columns(self.db, "approvals"))

    def test_24_25_33_have_ledger_rows_and_25_is_repeatable(self):
        expected = {
            24: "personal_director_tasks",
            25: "repository_write_approval_consumption",
            33: "public_seo_pages",
            34: "append_only_security_evidence_and_channel_gate_audit",
        }
        for version, name in expected.items():
            self.assertEqual(
                self.db.execute(
                    "SELECT name FROM schema_migrations WHERE version=?", (version,)
                ).fetchone()[0],
                name,
            )
        migration_25 = (ROOT / "migrations" / MIGRATIONS[4][1]).read_text(encoding="utf-8")
        self.db.executescript(migration_25)
        self.db.executescript(migration_25)
        self.assertEqual(
            self.db.execute("SELECT COUNT(*) FROM schema_migrations WHERE version=25").fetchone()[0],
            1,
        )

    def test_31_to_32_replaces_legacy_hs256_seed_with_asymmetric_algorithms(self):
        rows = self.db.execute("SELECT allowed_algorithms_json FROM auth_trust_policies ORDER BY session_surface,tenant_id").fetchall()
        self.assertGreaterEqual(len(rows), 2)
        for (algorithms_json,) in rows:
            algorithms = json.loads(algorithms_json)
            self.assertEqual(algorithms, ["EdDSA", "RS256", "ES256"])
            self.assertNotIn("HS256", algorithms)
    def test_billing_policy_and_runtime_control_schema_are_untouched(self):
        policy = self.db.execute(
            "SELECT value_json FROM system_settings WHERE key='billing_policy'"
        ).fetchone()[0]
        self.assertEqual(
            json.loads(policy),
            {"mode": "free-only", "paid_services_allowed": False, "automatic_upgrades_allowed": False},
        )
        runtime_columns = columns(self.db, "agent_runtime_controls")
        self.assertNotIn("billing_kill_lock_enabled", runtime_columns)
        self.assertNotIn("billing_lock_reason", runtime_columns)

    def test_memory_tables_have_project_scope_columns_and_indexes(self):
        self.assertIn("project_id", columns(self.db, "employee_memories"))
        self.assertIn("project_id", columns(self.db, "employee_memory_events"))
        indexes = {row[0] for row in self.db.execute(
            "SELECT name FROM sqlite_master WHERE type='index'"
        )}
        self.assertIn("idx_employee_memories_triple", indexes)
        self.assertIn("idx_employee_memory_events_triple", indexes)

    def test_memory_project_foreign_keys_use_cascade_and_preserve_scope_index_prefixes(self):
        memory_fk = [row for row in self.db.execute("PRAGMA foreign_key_list(employee_memories)") if row[3] == "project_id"]
        event_fk = [row for row in self.db.execute("PRAGMA foreign_key_list(employee_memory_events)") if row[3] == "project_id"]
        self.assertEqual(memory_fk[0][6], "CASCADE")
        self.assertEqual(event_fk[0][6], "CASCADE")
        memory_index = self.db.execute("SELECT sql FROM sqlite_master WHERE name='idx_employee_memories_triple'").fetchone()[0]
        event_index = self.db.execute("SELECT sql FROM sqlite_master WHERE name='idx_employee_memory_events_triple'").fetchone()[0]
        self.assertIn("tenant_id,project_id,employee_agent_id,memory_tier,namespace_key,updated_at DESC", memory_index)
        self.assertIn("tenant_id,project_id,employee_agent_id,created_at DESC", event_index)
    def test_real_memory_insert_and_update_enforce_triple_scope(self):
        self.db.execute("""
          INSERT INTO employee_memories
            (id,tenant_id,project_id,employee_agent_id,memory_tier,namespace_key,content_text,created_by)
          VALUES('memory-a','tenant-a','project-a','employee-a','semantic','tenant-a:employee-a','valid memory','owner-a')
        """)
        self.db.execute("""
          INSERT INTO employee_memory_events
            (id,tenant_id,project_id,employee_agent_id,memory_id,event_type,metadata_json,actor_user_id)
          VALUES('memory-event-a','tenant-a','project-a','employee-a','memory-a','created','{}','owner-a')
        """)
        with self.assertRaisesRegex(sqlite3.IntegrityError, "employee_memory_record_triple_scope_mismatch"):
            self.db.execute("""
              INSERT INTO employee_memories
                (id,tenant_id,project_id,employee_agent_id,memory_tier,namespace_key,content_text)
              VALUES('memory-cross','tenant-a','project-a','employee-b','semantic','bad','cross tenant')
            """)
        with self.assertRaisesRegex(sqlite3.IntegrityError, "employee_memory_record_triple_scope_mismatch"):
            self.db.execute("UPDATE employee_memories SET project_id='project-b' WHERE id='memory-a'")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "employee_memory_triple_scope_mismatch"):
            self.db.execute("""
              INSERT INTO employee_memory_events
                (id,tenant_id,project_id,employee_agent_id,event_type)
              VALUES('memory-event-cross','tenant-a','project-a','employee-b','created')
            """)
        with self.assertRaisesRegex(sqlite3.IntegrityError, "employee_memory_triple_scope_mismatch|employee_memory_event_link_scope_mismatch"):
            self.db.execute("UPDATE employee_memory_events SET project_id='project-b' WHERE id='memory-event-a'")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "employee_memory_event_link_scope_mismatch"):
            self.db.execute("""
              INSERT INTO employee_memory_events
                (id,tenant_id,project_id,employee_agent_id,memory_id,event_type)
              VALUES('memory-event-wrong-link','tenant-a','project-c','employee-a','memory-a','read')
            """)

    def test_legacy_memory_scope_backfill_is_unambiguous_or_fails_closed(self):
        # A legacy 0029 table without project_id is upgraded by the same preflight used before 0032.
        legacy = sqlite3.connect(":memory:")
        legacy.execute("PRAGMA foreign_keys=ON")
        legacy.executescript("""
          CREATE TABLE projects(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL);
          CREATE TABLE agents(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL);
          CREATE TABLE manager_assignments(tenant_id TEXT,project_id TEXT,employee_agent_id TEXT,status TEXT);
          CREATE TABLE employee_memories(id TEXT PRIMARY KEY,tenant_id TEXT,employee_agent_id TEXT);
          CREATE TABLE employee_memory_events(id TEXT PRIMARY KEY,tenant_id TEXT,employee_agent_id TEXT,memory_id TEXT);
          INSERT INTO projects VALUES('p1','t1');
          INSERT INTO agents VALUES('a1','t1');
          INSERT INTO manager_assignments VALUES('t1','p1','a1','queued');
          INSERT INTO employee_memories VALUES('m1','t1','a1');
          INSERT INTO employee_memory_events VALUES('e1','t1','a1','m1');
        """)
        prepare_memory_project_scope(legacy)
        self.assertEqual(legacy.execute("SELECT project_id FROM employee_memories").fetchone()[0], "p1")
        self.assertEqual(legacy.execute("SELECT project_id FROM employee_memory_events").fetchone()[0], "p1")
        legacy.close()

    def test_ambiguous_legacy_memory_scope_fails_closed(self):
        legacy = sqlite3.connect(":memory:")
        legacy.execute("PRAGMA foreign_keys=ON")
        legacy.executescript("""
          CREATE TABLE projects(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL);
          CREATE TABLE agents(id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL);
          CREATE TABLE manager_assignments(tenant_id TEXT,project_id TEXT,employee_agent_id TEXT,status TEXT);
          CREATE TABLE employee_memories(id TEXT PRIMARY KEY,tenant_id TEXT,employee_agent_id TEXT);
          CREATE TABLE employee_memory_events(id TEXT PRIMARY KEY,tenant_id TEXT,employee_agent_id TEXT,memory_id TEXT);
          INSERT INTO projects VALUES('p1','t1'),('p2','t1');
          INSERT INTO agents VALUES('a1','t1');
          INSERT INTO manager_assignments VALUES('t1','p1','a1','queued');
          INSERT INTO manager_assignments VALUES('t1','p2','a1','running');
          INSERT INTO employee_memories VALUES('m1','t1','a1');
          INSERT INTO employee_memory_events VALUES('e1','t1','a1','m1');
        """)
        with self.assertRaisesRegex(RuntimeError, "Fail-closed"):
            prepare_memory_project_scope(legacy)
        legacy.close()

    def test_foreign_key_check_is_clean_after_chain_and_writes(self):
        violations = self.db.execute("PRAGMA foreign_key_check").fetchall()
        self.assertEqual(violations, [])

    def test_migration_32_has_one_memory_record_trigger_pair(self):
        names = {row[0] for row in self.db.execute(
            "SELECT name FROM sqlite_master WHERE type='trigger'"
        )}
        self.assertIn("trg_employee_memory_record_scope_insert", names)
        self.assertIn("trg_employee_memory_record_scope_update", names)
        self.assertEqual(sum(n.startswith("trg_employee_memory_record_scope_") for n in names), 2)


if __name__ == "__main__":
    unittest.main(verbosity=2)
