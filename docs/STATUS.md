# OQ VARENTO — verified project status

Last checked: 2026-12-25

## Live infrastructure

- Repository: https://github.com/sotakofficial/OQ-VARENTO
- Production Worker: https://oq-varento-core.sotakofficial1.workers.dev
- Staging Worker: https://oq-varento-staging.sotakofficial1.workers.dev
- Production D1: `oq-varento-core` (`909286da-a8ee-4883-bd5f-8e6db2e02839`)
- Staging D1: `oq-varento-staging` (`18e957dd-af51-4500-a2e0-e7c6571abc7b`)
- Both Workers have separate D1 bindings and Cloudflare AI bindings.

## Latest database verification

Both databases currently have the same user-defined SQLite object names:

- 45 application tables
- 35 indexes
- 44 triggers
- 124 user-defined schema objects total

Both databases have migrations 16–19 recorded and applied:

- 16 — tenant-bound authentication sessions. Existing unscoped sessions were revoked.
- 17 — nine manager/project/agent scope and AI budget guards.
- 18 — verified-user text chat flag seeded if absent.
- 19 — fourteen project/task/run/approval/audit tenant-scope guards.

Historical migration records 1–15 are not fully aligned: staging records 1–15; production records 1–13. Do not invent missing historical entries. The current verified DDL is captured in `schema/current-d1-schema.sql`; see `migrations/README.md`.

Live staging tests rejected cross-tenant task/project, project-environment, and agent-run inserts. The daily AI budget trigger also rejected an 8,001-neuron update with `daily_ai_free_budget_exceeded`. Temporary test rows were removed.

## Implemented in source and deployed to staging

- Tenant-bound user and owner sessions; user login accepts the owner role within a personal tenant.
- Request-body byte limits are enforced even when `Content-Length` is absent.
- Task claiming is atomic; failed task-run initialization restores the task to the queue.
- Email-verified registration endpoints and Arabic registration/verification pages. Registration is gated until both Brevo settings and the owner feature flag are configured.
- Owner feature-flag controls with server-side allowlists, provider prerequisites, audit logging, and protected owner access.
- Manager administration page: create managers, grant/revoke project access, register workspaces, create projects, and register logical development/staging/production environments.
- Logical environments are deliberately left in `provisioning`; no runtime is declared ready until a real isolated execution environment is connected and tested.
- Corrected owner POST method allowlist so manager, workspace, project, environment, and feature-management APIs reach authorization checks rather than being rejected as method-not-allowed.
- Supplier payout inputs map to the ledger's `vendor` enum. Payout creation and approval are blocked while the verified payout-provider feature remains disabled.
- Manager access and workspace changes now write audit records in the same D1 batch as the underlying change.

Latest staging deployment:
- Deployment: `74d6104b-fa98-46b8-a1ac-9255373bf43e`
- Version: `22d09550-08ac-41c3-977f-35e198f51571`
- Traffic: 100%

The previous staging live smoke suite passed on the preceding release. A fresh live smoke run is required for this latest staging deployment before promoting it to production.

## Production deployment state

Production is still on the previous Worker release:

- Deployment: `9da81af8-041a-4e0e-8ef5-0bd97d63db47`
- Version: `3155522a-5635-424e-8bd6-3f0453bf1686`
- Traffic: 100%

The new registration, owner controls, manager/project/environment pages, and payout gates must not be described as live in production until the latest staging smoke succeeds and the new production version is deployed and checked.

## Owner activation still required

Production currently has zero user accounts and zero owner memberships. The browser-only bootstrap helper is live:

https://oq-varento-core.sotakofficial1.workers.dev/owner/bootstrap-helper

The owner must run the generated SQL in the production D1 console, then set a new owner password at:

https://oq-varento-core.sotakofficial1.workers.dev/owner/setup

No staging password hash or session is copied into production. Never send the bootstrap token, password, or session cookie in chat.

## Integrations and features intentionally not activated

- Brevo is not configured on either Worker. The only current Worker bindings are AI and D1. Public registration therefore remains closed.
- GitHub App/OAuth credentials and per-user repository grants are not configured. The task runner generates and records AI plans; it does not yet edit repositories or execute external tools.
- Payment collection, subscriptions, deposits, withdrawals, and payouts are not connected to a verified payment provider. The ledger remains simulation/accounting-only.
- Video generation, character animation, audio/video live streaming, media storage/transcoding, and provider-backed moderation are not complete.
- Project environment records are metadata only; there is no actual isolated code runner, preview runtime, or production-promotion pipeline yet.
- Data export/deletion, retention automation, full incident response, and complete cross-tenant IDOR coverage still need implementation and acceptance tests.

## Release sequence

1. Run the latest staging live smoke suite against deployment `74d6104b-fa98-46b8-a1ac-9255373bf43e`.
2. Promote the exact tested Worker source to production with the production D1 binding.
3. Run production health, homepage/PWA, registration-gate, and owner-route smoke tests.
4. Complete production owner bootstrap and verify owner login/logout/password change.
5. Configure and verify email delivery before opening registration.
6. Add GitHub App/OAuth execution with per-user/repository grants and approval-gated writes.
7. Integrate payment, media, privacy, and moderation providers before enabling those feature flags.

A successful build is not a completed product. A deployed Worker is not proof every feature works. Only tested, provider-backed behavior may be marked complete.
