# OQ VARENTO — verified project status

Last checked: 2026-12-25

## Live infrastructure and releases

- Repository: https://github.com/sotakofficial/OQ-VARENTO
- Production Worker: https://oq-varento-core.sotakofficial1.workers.dev
- Staging Worker: https://oq-varento-staging.sotakofficial1.workers.dev
- Production D1: `oq-varento-core` (`909286da-a8ee-4883-bd5f-8e6db2e02839`)
- Staging D1: `oq-varento-staging` (`18e957dd-af51-4500-a2e0-e7c6571abc7b`)

Latest deployed Worker releases remain:
- Staging deployment `5498760a-8eda-4254-83a9-9384ccbc7393`, version `fa3f1070-2adc-4fc4-9fcb-ef389c3aa9cd`, 100% traffic.
- Production deployment `e2320b98-5ebc-4865-8899-51e0fabaca6a`, version `2ccc3211-ea45-47d1-9d96-81ae014db32c`, 100% traffic.
- Both releases passed post-deployment smoke tests in GitHub Actions run `51714578732`.

## Database verification

Migrations 16–20 are recorded and applied in both D1 databases. Migration 20 adds `agent_runtime_controls`, `agent_jobs`, and `agent_job_events`, plus tenant-scope triggers and indexes. Both databases were read back after application; the migration record and default control row exist.

Runtime defaults: emergency stop off, max parallel agents 3, daily monetary budget unconfigured (zero), external-action approval required.

## Implemented and deployed

- Tenant-bound owner/user sessions and personal-tenant owner-role login.
- Request body byte limits independent of `Content-Length`.
- Atomic task claiming and queue recovery if run initialization fails.
- Email-verification registration endpoints and Arabic registration/verification pages, gated on Brevo configuration and an owner feature flag.
- Owner feature-flag controls with server-side allowlists, provider prerequisites, and audit logging.
- Manager administration: create managers, grant/revoke project access, register workspaces, create projects, and register logical development/staging/production environments.
- Logical environments remain `provisioning`; they are metadata only until a real isolated runtime is connected and verified.
- User text-chat persistence and owner-assistant text endpoint using the configured Cloudflare AI binding.
- Manager access, workspace, project, environment, and feature-flag changes write audit events with their database changes in a D1 batch.
- Browser security headers and six-character password UI policy.
- PR #9 merged: durable job/control schema, authenticated owner runtime-control APIs, and emergency-stop guard on manual task dispatch. Its Worker changes have not been deployed.

## In progress — PR #10

- Adds a five-minute Cron trigger to Staging and Production configuration.
- Persists a durable job row atomically with each new task.
- Adds a scheduled D1-backed task planner with conditional job claiming, lease expiry recovery, retry attempts, tenant scoping, and concurrency checks.
- Adds runtime-control fields to the owner dashboard. Emergency stop blocks new scheduled work; external-action approval remains mandatory.
- The scheduled worker generates and records an AI execution plan only. It does not modify repositories, execute arbitrary code, or publish. Tasks remain blocked for implementation/review.
- Daily monetary budget is stored and displayed but is not enforced yet because provider cost accounting is not integrated.
- PR #10 is awaiting CI. No code from PR #10 has been deployed.

## Not yet complete / blocked

- Owner Executive Director still does not make verified repository changes or execute external tools.
- Personal Director and Owner Executive Director have separate sessions/entry points, but full model/tool/permission and memory-isolation acceptance is incomplete.
- Durable queue planning is in progress; task pause/resume/cancel APIs, push notifications, and verified background execution of actual project changes remain incomplete.
- Strict monetary budget enforcement and full concurrency/load tests remain incomplete.
- GitHub App/OAuth credentials and per-user repository grants are not configured.
- Project environment records are metadata only; no isolated code runner, preview runtime, or approval-gated promotion pipeline exists.
- Brevo is not configured on either Worker. Public registration and email recovery remain closed. The `oqvarento.eu.org` zone is pending and Cloudflare Email Sending is not configured for arbitrary public recipients.
- Payment collection, subscriptions, deposits, withdrawals, and payouts are not connected to a verified provider. The ledger remains simulation/accounting-only.
- Video generation, character animation, live audio/video, media storage/transcoding, and provider-backed moderation are not complete.
- Data export/deletion, retention automation, incident response, and full cross-tenant IDOR coverage still need implementation and acceptance tests.
- Production currently has zero user accounts and zero owner memberships. The owner bootstrap helper is live at https://oq-varento-core.sotakofficial1.workers.dev/owner/bootstrap-helper. The owner must execute its generated SQL in the production D1 console and choose their password at https://oq-varento-core.sotakofficial1.workers.dev/owner/setup. Never send bootstrap tokens or passwords in chat.

## Next execution order

1. Complete PR #10 CI, validate Cron behavior in Staging, and deploy Staging only after tests pass.
2. Add owner-visible task event timelines and pause/resume/cancel controls with safe state transitions.
3. Configure GitHub App/OAuth with least-privilege repository grants, isolated branch/sandbox execution, CI evidence, exact-payload approvals, promotion, and rollback.
4. Build complete responsive user and owner chat experiences from the approved reference designs, preserving identity, memory, tool, and data isolation.
5. Integrate provider-backed multimodal, media, voice, email/calendar/browser and model-router capabilities.
6. Finish payment, privacy, retention, incident response, and tenant-isolation acceptance testing.

A successful build is not a completed product. A deployed Worker is not proof every feature works. Only tested, provider-backed behavior may be marked complete.
