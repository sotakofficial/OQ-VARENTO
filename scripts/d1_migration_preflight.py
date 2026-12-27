#!/usr/bin/env python3
"""Fail-closed, local-SQLite preflight helpers for D1 migrations 0025 and 0032.

This utility only accepts a local SQLite file path. It has no Cloudflare API,
Wrangler remote, credentials, or network code.
"""
from pathlib import Path
import argparse
import sqlite3


def table_columns(db, table):
    return {row[1] for row in db.execute(f'PRAGMA table_info("{table}")')}


def ensure_column(db, table, column, ddl):
    if column not in table_columns(db, table):
        db.execute(f'ALTER TABLE "{table}" ADD COLUMN {ddl}')


def ensure_approval_consumed_column(db):
    ensure_column(db, "approvals", "consumed_at", "consumed_at TEXT")


def prepare_memory_project_scope(db):
    """Ensure columns, backfill only uniquely attributable rows, and fail closed."""
    ensure_column(
        db, "employee_memories", "project_id",
        "project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT",
    )
    ensure_column(
        db, "employee_memory_events", "project_id",
        "project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT",
    )
    db.execute("""
      UPDATE employee_memories
      SET project_id = (
        SELECT MIN(ma.project_id)
        FROM manager_assignments ma
        WHERE ma.tenant_id=employee_memories.tenant_id
          AND ma.employee_agent_id=employee_memories.employee_agent_id
          AND ma.status!='cancelled'
        GROUP BY ma.tenant_id,ma.employee_agent_id
        HAVING COUNT(DISTINCT ma.project_id)=1
      )
      WHERE project_id IS NULL
        AND (SELECT COUNT(DISTINCT ma.project_id)
             FROM manager_assignments ma
             WHERE ma.tenant_id=employee_memories.tenant_id
               AND ma.employee_agent_id=employee_memories.employee_agent_id
               AND ma.status!='cancelled')=1
    """)
    db.execute("""
      UPDATE employee_memory_events
      SET project_id = COALESCE(
        (SELECT m.project_id FROM employee_memories m
         WHERE m.id=employee_memory_events.memory_id
           AND m.tenant_id=employee_memory_events.tenant_id
           AND m.employee_agent_id=employee_memory_events.employee_agent_id),
        (SELECT MIN(ma.project_id)
         FROM manager_assignments ma
         WHERE ma.tenant_id=employee_memory_events.tenant_id
           AND ma.employee_agent_id=employee_memory_events.employee_agent_id
           AND ma.status!='cancelled'
         GROUP BY ma.tenant_id,ma.employee_agent_id
         HAVING COUNT(DISTINCT ma.project_id)=1)
      )
      WHERE project_id IS NULL
    """)
    unresolved_memories = db.execute(
        "SELECT COUNT(*) FROM employee_memories WHERE project_id IS NULL"
    ).fetchone()[0]
    unresolved_events = db.execute(
        "SELECT COUNT(*) FROM employee_memory_events WHERE project_id IS NULL"
    ).fetchone()[0]
    if unresolved_memories or unresolved_events:
        raise RuntimeError(
            "Fail-closed: cannot infer project scope for "
            f"{unresolved_memories} employee memories and {unresolved_events} memory events"
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", required=True, help="Path to a LOCAL SQLite database file")
    parser.add_argument("--migration", required=True, choices=("25", "32"))
    args = parser.parse_args()
    path = Path(args.database).expanduser().resolve()
    if not path.is_file():
        parser.error("database must be an existing local SQLite file; remote D1 is not supported")
    db = sqlite3.connect(str(path))
    try:
        db.execute("PRAGMA foreign_keys=ON")
        if args.migration == "25":
            ensure_approval_consumed_column(db)
        else:
            prepare_memory_project_scope(db)
        violations = db.execute("PRAGMA foreign_key_check").fetchall()
        if violations:
            raise RuntimeError(f"Foreign-key violations remain after preflight: {len(violations)}")
        db.commit()
        print(f"Local SQLite preflight for migration {args.migration}: OK")
    finally:
        db.close()


if __name__ == "__main__":
    main()
