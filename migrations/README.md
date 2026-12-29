# D1 migrations and schema baseline

## Current database state (2026-12-25)

- Production and staging have migration 20 recorded and applied.
- Migration 20 adds three tenant-scoped application tables, three indexes, and four tenant/actor-scope triggers. The baseline object counts above migration 20 were 45 tables, 35 indexes, and 44 triggers.
- Both databases were checked after application: the three tables, the migration record, and the default runtime-control row are present.
- Runtime controls default to kill switch off, concurrency 3, no configured monetary budget (zero means no budget is configured), and mandatory approval for external actions.

## Versioned migrations preserved in this repository

- `0016_tenant_bound_auth_sessions.sql`: adds `auth_sessions.tenant_id`, indexes tenant/user lookup, and revokes legacy sessions that had no tenant scope.
- `0017_tenant_scoped_manager_and_ai_budget_triggers.sql`: installs nine database guards for manager/project/agent tenant consistency and the daily free-AI neuron ceiling.
- `0018_verified_user_text_chat_flag_seed.sql`: seeds the verified-user text-chat flag only when absent.
- `0019_tenant_scoped_projects_tasks_runs_and_audit.sql`: adds 14 tenant-consistency guards for projects, tasks, manager assignments/delegations, environments, agent runs, approvals, and audit actors.
- `0020_durable_agent_runtime_control_plane.sql`: adds per-tenant runtime safety settings, durable scheduled/queued job records, job event history, retry/lease fields, and tenant/actor-scope guards.

## Historical migrations 1–15

The live databases predate the checked-in migration directory. Their migration histories were created independently and are not identical:

- Staging records versions 1–15.
- Production records versions 1–13; its older migration numbering differs from staging.
- Both databases have migrations 16–20 recorded and applied.

Do not fabricate missing historical migration records or execute an inferred baseline against a live database. The complete DDL reference snapshot is in `schema/current-d1-schema.sql`. It is a review/recovery reference, not an executable migration and will be refreshed separately after schema acceptance.

## Change procedure

1. Add a new numbered SQL file; never edit an already-applied migration.
2. Apply to staging first.
3. Verify table/index/trigger definitions and run staging acceptance tests.
4. Apply the same migration to production only after staging passes.
5. Record the applied version and runtime evidence in `docs/STATUS.md`.

Production and staging are separate databases. Never copy credentials, sessions, bootstrap tokens, or user data between them.

**Runtime status:** The Staging Worker now creates durable jobs for newly created tasks and consumes those jobs on a five-minute Cron schedule. Its emergency stop is enforced before scheduled dispatch. The scheduled agent currently generates a plan only; it does not edit repository files or deploy. Production has not yet received this Worker integration. The daily monetary budget is stored but not enforced because provider cost metering is not implemented. A scheduled AI task has not yet completed end-to-end acceptance testing.


- `0022_owner_directives_for_managers_and_agents.sql`: adds owner-issued, tenant-scoped operating directives, scope/priority/status fields, and creator/revoker membership guards. Apply to Staging first and verify owner-only API, audit records, and directive injection before considering Production.


- `0023_project_scoped_github_execution_targets.sql`: adds tenant-scoped project-to-GitHub-repository bindings and tenant/creator-scope guards. Applied to Staging on 2026-12-25. The Staging Worker now supports bounded AI-generated GitHub branches and Pull Requests for connected projects; the runtime requires a Cloudflare Worker secret named `GITHUB_TOKEN`. Production migration and Worker remain unchanged pending Staging end-to-end acceptance and explicit production approval.


- Manager-first execution and owner manual/scheduled queue unification were deployed to Staging in Worker v125 after CI run 280 passed. The scheduled E2E test verified manager delegation followed by employee plan generation; it did not edit repository files.
- Real GitHub branch/commit/Pull Request execution remains gated until the Staging Worker secret `GITHUB_TOKEN` is configured and a project repository is connected. Production is unchanged.


- `0024_personal_director_tasks.sql`: adds a separate tenant- and user-owned task list plus append-only task events for the Personal Director. Staging D1 migration 24 is applied and read back. Owner workforce tasks and manager/employee assignments are not shared with user tasks.


- `0025_repository_write_approval_consumption.sql`: adds a one-time consumption marker and lookup index for task-scoped repository-write approvals. Applied to Staging D1 as migration 25. Repository writes now pause for an owner decision; approval requeues the exact task scope and is consumed only after a Pull Request is created.


## 2026-12-26 repository-write approval gate

- Migration `0025_repository_write_approval_consumption.sql` is applied to Staging D1. It adds `approvals.consumed_at` and a pending repository-write lookup index.
- Staging repository writes require one-time owner approval bound to the task/repository/manager/employee scope; the approval is consumed after Pull Request creation.
- The GitHub executor remains blocked until `GITHUB_TOKEN` is configured on the Staging Worker and a project repository connection is created. Production remains unchanged.


- 2026-12-26: Staging Worker v130 applies the specialist employee role allowlist. An explicitly assigned inactive/non-employee agent is not replaced by another agent; unassigned tasks can fall back only to active specialist employee roles. Main CI run `51863774681` passed runtime tests and both Staging/Production smoke suites. Production remains unchanged.


- `0026_backfill_legacy_agent_jobs_and_activate_specialists.sql`: restores durable jobs for legacy queued tasks that predate the queue migration and activates only specialist employee roles still marked `planned`. It does not reactivate paused/error employees or promote personal/system directors into employee roles. The scheduler also performs an idempotent tenant-scoped repair so newly discovered legacy tasks cannot remain stranded.


- `0027_backfill_task_descriptions_from_assignments.sql`: repairs legacy tasks whose descriptions are empty by copying the latest non-empty manager assignment instructions within the same tenant and project. Existing non-empty descriptions are preserved. Applied to Staging on 2026-12-26 after the queue recovery and manager preflight acceptance run.


- `0028_personal_director_opt_in_memory.sql`: adds user-controlled Personal Director memories, tenant/user-scoped list/create/delete APIs, and metadata-only memory events. Only explicitly saved memories are included in the Personal Director context. Apply to Staging first; Production remains unchanged pending acceptance.


- `0028_personal_director_opt_in_memory.sql`: applied to Staging D1 on 2026-12-26 and verified at schema version 28. It has not been applied to Production.


## 2026-12-26 — Phase 2 additive platform domain schema

- `0029_unified_platform_domain_schema.sql` adds the employee memory/evaluation model, teams/workflows, role grants, brand kits, tool catalog/connections/capability grants, model-provider references, voice sessions, app versions/deployments/SEO jobs, video/channel publishing records, CRM/invoices/expenses, automation/browser tasks, marketplace/referrals, usage metering, manager action events, and system alerts.
- The migration reuses the existing tenant, user, membership, subscription, wallet, treasury, task, agent, approval, conversation, and audit tables. It does not create duplicate sources of truth.
- The exact 46 provider catalog entries are seeded in the requested order, all as `unverified`, pricing `unknown`, and globally disabled. No provider is connected or represented as free.
- Secret values are never stored in D1; only opaque secret-manager references are modeled.
- The migration has automated SQLite execution and cross-tenant negative tests in `tests/schema_migration_0029_test.py`; TypeScript API request parsers have Vitest coverage.
- **Applied to Staging D1 on 2026-12-26 after CI passed.** Read-back confirms schema version 29, 91 tables, 104 triggers, and 46 ordered unverified catalog rows. Production remains unchanged.


- 0030_security_trust_financial_signed_approvals.sql: adds separate owner/personal issuer-audience trust policies, a default-locked billing kill-lock, the EMP-023 least-privilege security role catalog entry, and exact-scope signed repository approvals. Applied to Staging D1 on 2026-12-26 after CI run #51989053886 passed. Read-back confirms schema version 30 and the expected objects/default lock. Production remains unchanged. Runtime enforcement and route handlers are not yet complete; see docs/PHASE_5_SECURITY_FINANCIAL_EXECUTION_CONTROLS.md.


## 2026-12-27 — Migration 21–33 safety repair review

A dedicated review branch corrects the 0024/0025/0033 ledger entries, makes the 0025 column preflight conditional, adds project scope to employee memories/events, removes duplicate 0032 memory triggers, and removes billing-policy/column writes from the 0030/0032 application path. See `docs/D1-MIGRATIONS-21-33-REPAIR.md`.

The Production state-20 test fixture is schema-only (no live data). The migration chain is dry-run against that exact schema plus synthetic test records. A full data export was intentionally not started because D1 export locks the source database and requires D1 Write permission; Production remains untouched. The branch is not a Production migration approval.


- `0034_tenant_d1_dispatch_store.sql`: adds tenant-scoped dispatch idempotency and neuron reservations, database-enforced queue backpressure, immutable reservation metadata, and tenant-scoped circuit-breaker state. The migration is additive and leaves migrations 0020 and 0032–0033 unchanged. Apply to Staging only after CI and schema acceptance; Production is not included.


- Dispatch scope clarification: Migration 0034's queue-depth and 8,000-neuron reservations apply only to project AI dispatch jobs marked with a non-null `idempotency_key`. Legacy/manual/non-AI `agent_jobs` rows without that marker are excluded from dispatch queue depth and neuron reservations. Tenant/JWT/RBAC/RLS isolation remains applicable to user data and tenant-owned records independently of dispatch budgets. The existing `UNIQUE(tenant_id, task_id)` invariant is supplied by migration 0020 and is not redefined by 0034.
