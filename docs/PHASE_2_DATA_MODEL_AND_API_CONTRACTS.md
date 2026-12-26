# OQ VARENTO — Phase 2 Data Model and API Contract

**Status:** PR #129 merged; migration 0029 applied to Staging and read-back verified. Production remains unchanged.

## 1. Database strategy and compatibility decision

The live application is currently Cloudflare Workers + D1 (SQLite), not PostgreSQL. The existing D1 schema already owns tenants, users, memberships, owner and personal conversations, tasks, agents, managers, approvals, audit events, subscriptions, wallet ledger, treasury journals/payouts, trends, and explicit Personal Director memories.

Therefore Phase 2 extends that database with migration `0029_unified_platform_domain_schema.sql`. It does not create a parallel PostgreSQL database, does not rename existing tables, and does not rewrite historical migrations. A future PostgreSQL/pgvector move is an explicit architecture decision requiring a separate dual-write/backfill/cutover plan; it is not silently introduced here.

D1 does not provide PostgreSQL Row-Level Security. Isolation is enforced as defense in depth:
1. Resolve tenant and principal only from the authenticated server-side session.
2. Include `tenant_id = ?` in every tenant-owned SELECT/UPDATE/DELETE and bind the tenant ID from the session.
3. Enforce cross-table tenant consistency with D1 triggers on writes.
4. Use composite foreign keys for tenant-owned parent/child relationships where supported by the schema.
5. Run negative tests proving cross-tenant references fail.
6. Keep owner and personal director sessions and resource scopes separate.
7. Never expose provider credential values in D1, logs, audit payloads, exports, or model context. Store only a secret-manager reference.

The migration is additive and must be applied to Staging first. The checked-in schema snapshot remains a recovery/reference artifact, not a migration.

## 2. Existing tables reused — no duplicate sources of truth

| Agreed logical concept | Existing authoritative table(s) |
|---|---|
| tenants, users, memberships | `tenants`, `users`, `tenant_memberships` |
| subscriptions and plans | `subscription_plans`, `subscriptions`, `plan_entitlements`, `billing_events` |
| usage and wallet ledger | `feature_usage`, `wallet_ledger`, `treasury_journals`, `treasury_journal_lines` |
| payout and reconciliation | `treasury_payouts`, `treasury_reconciliations`, `treasury_payment_providers` |
| AI employees and directors | `agents`, `ai_managers`, `manager_assignments`, `manager_delegations` |
| tasks and durable jobs | `tasks`, `agent_runs`, `agent_jobs`, `agent_job_events` |
| approvals and manager directives | `approvals`, `owner_directives` |
| audit | `audit_events`, `treasury_audit_log` |
| conversations | `conversations`, `conversation_messages`, `owner_assistant_conversations`, `owner_assistant_messages` |
| user-controlled personal memory | `user_personal_memories`, `user_personal_memory_events` |

No duplicate `tenants`, `users`, `subscriptions_plans`, `orders_payouts`, `approval_requests`, or `audit_logs` tables are created. The logical names map to the existing authoritative tables above.

## 3. New additive domain tables in migration 0029

The migration creates 34 tables, 13 indexes in its first schema block plus additional query indexes, and tenant/actor consistency triggers. It includes:

- Identity and permissions: `tenant_roles`, `tenant_role_permissions`, `user_role_bindings`.
- Brand identity: `brand_kits`.
- Employee memory and quality: `employee_memories`, `employee_memory_events`, `employee_evaluations`.
- Collaboration: `agent_teams`, `agent_team_members`, `agent_workflows`.
- Tools and model routing: `tool_catalog`, `tenant_tool_connections`, `employee_tool_grants`, `model_provider_configs`.
- Voice: `voice_sessions`.
- App factory and deployment: `generated_apps`, `app_versions`, `deployments`, `seo_indexing_jobs`.
- Media and channels: `video_projects`, `social_channels`, `scheduled_posts`, `channel_audits`.
- Business suite: `crm_contacts`, `company_invoices`, `company_expenses`.
- Automation and browser: `automation_flows`, `browser_tasks`.
- Manager audit trail: `manager_action_events`.
- Metering and provider routing: `usage_meter_events`, `model_provider_configs`.
- Marketplace and referrals: `marketplace_listings`, `marketplace_orders`, `referrals_affiliates`.
- Alerts: `system_alerts`.

The marketplace order model deliberately records separate buyer and seller tenants: cross-tenant commerce is an explicit business relationship, not accidental data leakage. The listing's seller tenant must match its employee; the buyer user must belong to the buyer tenant. Settlement remains disabled until a verified payment provider and idempotent webhook/reconciliation flow exist.

## 4. Memory isolation model

Employee memory has three tiers: `short_term`, `semantic`, and `episodic`. Each row is keyed by `tenant_id`, `employee_agent_id`, and `namespace_key`; the server derives the namespace from the authenticated tenant and selected employee. A caller cannot supply another tenant's scope.

- Short-term: TTL-bound working context; expires automatically through a scheduled cleanup job added in the memory runtime phase.
- Semantic: approved durable facts and preferences; use an external vector adapter only after provider/storage selection and tenant-isolation tests.
- Episodic: events and decisions with source references and timestamps.
- Memory events record metadata only; they must not duplicate the full secret or restricted content.
- Consent and sensitivity are explicit columns. The runtime must enforce them before retrieval or model injection.
- Deletion must remove primary records, vector references, caches, and derived indexes under the retention policy.
- Independent employees never share memory namespaces by default. Team sharing requires an explicit grant and auditable scope.

The current migration stores canonical memory text in D1. It does not claim vector search is implemented.

## 5. Tool catalog and provider credentials

The migration seeds exactly 46 catalog entries in the agreed order. All rows start with:
- `integration_kind = unverified`
- `pricing_state = unknown`
- `enabled_globally = 0`

This preserves the catalog without claiming any tool is connected, free, API-enabled, or authorized. The only credential field is `credential_secret_ref`; no API key or password column exists. OAuth and API-key flows must store actual secrets in a managed secret vault and keep only opaque references in D1.

Every employee tool grant is scoped to a specific tenant, employee, connection, and capability, with an independent approval flag. Deny grants override allow grants in the runtime policy evaluator.

## 6. API contract rules

The OpenAPI 3.1 document is `docs/API_CONTRACTS_V1.yaml`. Shared TypeScript request contracts and strict parsers are in `src/contracts/api-v1.ts`.

- New additive endpoints use `/api/v1`; existing `/api/user` and `/api/owner` routes remain compatible until migrated.
- Tenant ID is not a client input. It is derived from the server-side session.
- Owner and personal director routes must validate session surface, role, tenant, resource ownership, and capability grants.
- All write requests require an idempotency key and bounded payloads.
- Conversation and execution modes are explicit. Conversation mode must not create tasks or trigger side effects.
- Async operations return a traceable task/resource ID; SSE streams status and evidence.
- WebSocket upgrades use short-lived single-use tickets; no cookies, API keys, or tokens in URL query strings.
- Provider connection creation is metadata-only. Secret entry is a separate secret-vault interaction.
- Production deployment, publishing, deletion, payments, signing, external messages, and account-level changes require action-specific approval.

### API domains specified

Conversations/messages; voice sessions; employees and employee memories; tool catalog/connections/verification; generated apps and deployments; browser tasks; SSE events; realtime WebSocket tickets. Further CRUD contracts for video, channel publishing, CRM, invoices, marketplace, workflow, and SEO are represented in the data model and will receive route-level contracts with their respective feature runtime rather than speculative endpoints without handlers.

## 7. Acceptance evidence

Automated tests added:
- `tests/schema_migration_0029_test.py`: applies the migration to an isolated SQLite baseline, checks the migration record and domain tables, verifies all 46 provider entries and their unverified status, and asserts cross-tenant employee memory, tool grant, browser project, and scheduled channel references are rejected.
- `tests/api-v1-contracts.test.ts`: validates conversation/execute mode, tenant override rejection, bounded payloads, allowed connection scopes, rejection of unknown fields (including raw API keys), and idempotency key format.
- CI now runs the SQLite migration/tenant-isolation test in addition to existing typecheck, Vitest, Worker syntax, and runtime suites.

## 8. Deployment and migration gate

1. Review the migration against the latest Staging schema snapshot.
2. Run CI and inspect all test logs.
3. Apply migration 0029 to Staging only after CI passes.
4. Read back all table/index/trigger definitions and schema version 29.
5. Run tenant-negative tests against the Staging D1 database using disposable synthetic tenant fixtures only.
6. Update the schema snapshot and migration runbook from the verified Staging database.
7. Do not apply to Production until the Staging release is accepted and separately authorized.

**Verified Staging status (2026-12-26):** migration version 29 is applied; Staging has 91 tables, 104 triggers and 46 ordered unverified provider entries. The migration has not been applied to Production. No Worker deployment, provider registration, paid service, or Production change was performed.
