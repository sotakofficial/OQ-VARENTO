# OQ VARENTO — verified project status

Last checked: 2026-12-25

## Live infrastructure and releases

- Repository: https://github.com/sotakofficial/OQ-VARENTO
- Production Worker: https://oq-varento-core.sotakofficial1.workers.dev
- Staging Worker: https://oq-varento-staging.sotakofficial1.workers.dev
- Production D1: `oq-varento-core` (`909286da-a8ee-4883-bd5f-8e6db2e02839`)
- Staging D1: `oq-varento-staging` (`18e957dd-af51-4500-a2e0-e7c6571abc7b`)

Latest staging release:
- Deployment: `9ca5c30e-0efc-42a4-b5d2-f5fb3f175e33`
- Version: `2b5082a2-0de5-4293-ac5a-04107daf2b95` (version 102)
- Traffic: 100%
- Includes merged browser security headers and the six-character password UI correction. Post-deployment live smoke passed in GitHub Actions run `51713767847` (staging and production).

Latest production release:
- Deployment: `7fa5f02c-1a19-422e-8029-1cc84639b4d6`
- Version: `2f333955-9c66-4aa2-9c70-2bd9593197be` (version 31)
- Traffic: 100%
- Includes merged browser security headers and the six-character password UI correction. Post-deployment live smoke passed in GitHub Actions run `51713767847`.

Both Workers retain separate D1 bindings and Cloudflare AI bindings. The production deployment uses the production D1 database, not staging.

## Database verification

Both databases have matching user-defined schema object names:

- 45 application tables
- 35 indexes
- 44 triggers
- 124 user-defined schema objects total

Migrations 16–19 are recorded and applied to both databases:

- 16 — tenant-bound authentication sessions; legacy unscoped sessions revoked.
- 17 — nine manager/project/agent scope and AI budget guards.
- 18 — verified-user text chat feature flag seeded if absent.
- 19 — fourteen project/task/run/approval/audit tenant-scope guards.

Historical migration records 1–15 remain different: staging records 1–15, production records 1–13. Do not fabricate missing history. The verified DDL snapshot is `schema/current-d1-schema.sql`; see `migrations/README.md`.

Live staging D1 tests rejected cross-tenant task/project, project-environment, and agent-run inserts. The daily AI budget trigger rejected an 8,001-neuron update with `daily_ai_free_budget_exceeded`. Temporary test rows were deleted.

## Implemented and deployed

- Tenant-bound owner/user sessions and personal-tenant owner-role login.
- Request body byte limits independent of `Content-Length`.
- Atomic task claiming and queue recovery if run initialization fails.
- Email-verification registration endpoints and Arabic registration/verification pages, gated on Brevo configuration and an owner feature flag.
- Owner feature-flag controls with server-side allowlists, provider prerequisites, and audit logging.
- Manager administration: create managers, grant/revoke project access, register workspaces, create projects, and register logical development/staging/production environments.
- Logical environments remain `provisioning`; they are metadata only until a real isolated runtime is connected and verified.
- Owner POST method allowlist corrected for feature, manager, workspace, project, and environment APIs.
- Supplier payout input mapped to the ledger's `vendor` enum. Payout creation and approval remain blocked while the verified payout-provider feature is disabled.
- Manager access, workspace, project, environment, and feature-flag changes write audit events with their database changes in a D1 batch.
- The legacy manager page was replaced by the new owner workspace page.

## Automated verification

Earlier baseline GitHub Actions run `51707229122` passed:
- dependency installation
- TypeScript typecheck
- Vitest unit suite
- staging Worker syntax
- generated production Worker syntax
- Worker runtime tests, including authenticated owner manager/project/environment workflows
- live staging health, homepage/PWA, registration gate, and owner-route authorization smoke tests

GitHub Actions run `51713767847` is the latest verified CI run. All three jobs completed successfully: syntax/typecheck/Vitest/runtime tests, staging live smoke tests, and production live smoke tests. Production health, homepage/PWA manifest, and owner-route protection passed. This run also supersedes the earlier post-deployment verification run `51713637635`.

## Owner activation still required

Production currently has zero user accounts and zero owner memberships. The browser-only bootstrap helper is live:

https://oq-varento-core.sotakofficial1.workers.dev/owner/bootstrap-helper

The owner must run the generated SQL in the production D1 console, then set a new owner password at:

https://oq-varento-core.sotakofficial1.workers.dev/owner/setup

No staging password hash or session was copied into production. Never send the bootstrap token, password, or session cookie in chat.

## Integrations and features still blocked

- Brevo is not configured on either Worker. Public registration and email recovery remain closed. Cloudflare Email Sending is also not ready for public signups: the `oqvarento.eu.org` zone is pending, no sending subdomain is configured, and the account's recipient mode is `verified_only`.
- GitHub App/OAuth credentials and per-user repository grants are not configured. The AI task runner generates and records plans; it does not yet edit repositories or execute external tools.
- Payment collection, subscriptions, deposits, withdrawals, and payouts are not connected to a verified provider. The ledger remains simulation/accounting-only.
- Video generation, character animation, live audio/video, media storage/transcoding, and provider-backed moderation are not complete.
- Project environment records are metadata only; there is no isolated code runner, preview runtime, or approval-gated promotion pipeline.
- Data export/deletion, retention automation, full incident response, and complete cross-tenant IDOR coverage still need implementation and acceptance tests.

## Next execution order

1. Complete production owner bootstrap and verify login/logout/password change.
2. Configure and verify email delivery before opening registration.
3. Implement GitHub App/OAuth execution with per-user/repository grants and approval-gated writes.
4. Integrate payment, media, privacy, and moderation providers before enabling those features.
A successful build is not a completed product. A deployed Worker is not proof every feature works. Only tested, provider-backed behavior may be marked complete.
