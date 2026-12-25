# OQ VARENTO — verified project status

Last checked: 2026-12-25

## Live infrastructure and releases

- Repository: https://github.com/sotakofficial/OQ-VARENTO
- Production Worker: https://oq-varento-core.sotakofficial1.workers.dev
- Staging Worker: https://oq-varento-staging.sotakofficial1.workers.dev
- Production D1: `oq-varento-core` (`909286da-a8ee-4883-bd5f-8e6db2e02839`)
- Staging D1: `oq-varento-staging` (`18e957dd-af51-4500-a2e0-e7c6571abc7b`)

The previous production release remains unchanged:
- Production deployment `e2320b98-5ebc-4865-8899-51e0fabaca6a`, version `2ccc3211-ea45-47d1-9d96-81ae014db32c`, 100% traffic.

Staging now runs PR #11 (which includes PR #10):
- Deployment `deb716f5-0a95-482e-9666-9eea1964f85b`, version `a374795b-5dee-4bd9-a4ac-48ad9411ef36`, 100% traffic.
- Cron trigger: `*/5 * * * *`.
- Bindings were read back and confirmed: D1 `DB`, AI `AI`; observability and persisted invocation logs remain enabled.
- GitHub Actions main push run `51803847986` is running after PR #11 merge; PR #11's pull-request CI run `51803768196` passed syntax/type/Vitest/runtime tests. PR #10's main push run `51803262875` passed both staging and production smoke suites. These smoke suites verify health, public pages/PWA and unauthenticated owner-route protection; they do not test an authenticated scheduled AI task end-to-end.

## Database verification

Migrations 16–20 are recorded and applied in both D1 databases. Migration 20 adds `agent_runtime_controls`, `agent_jobs`, and `agent_job_events`, plus tenant-scope triggers and indexes. Both databases were read back after application; the migration record and default control row exist.

Runtime defaults: emergency stop off, max parallel agents 3, daily monetary budget unconfigured (zero), external-action approval required.

Staging currently has eight pre-existing seeded tasks in `queued` state and zero durable jobs. PR #10 intentionally does not auto-enqueue old tasks; only tasks created after the new route is deployed create durable jobs. This prevents the new Cron trigger from unexpectedly running old seeded tasks.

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
- PR #9 merged: durable job/control schema, authenticated owner runtime-control APIs, and emergency-stop guard on manual task dispatch.
- PR #10 merged and deployed to Staging: five-minute scheduled job planner, durable task/job creation, conditional claims, lease expiry recovery, bounded retries, event records, concurrency ceiling, owner dashboard runtime settings, and emergency-stop enforcement for scheduled dispatch.
- PR #11 merged and deployed to Staging: owner-authenticated job listing, per-job event history, and safe pause/resume/cancel transitions for queued jobs. Running jobs cannot be cancelled mid-inference; the API refuses that request. The owner dashboard now displays job history and available controls.

## Not yet complete / blocked

- Scheduled Staging processing is configured, but a real queued-task-to-AI-plan end-to-end run has not yet been exercised. The current scheduled worker generates and records an AI execution plan only. It does not modify repositories, execute arbitrary code, or publish; tasks remain blocked for implementation/review.
- Production Worker has not been updated with PR #9/#10 runtime-control routes or Cron schedule; it remains on its previous release intentionally.
- Daily monetary budget is stored and displayed but not enforced because provider cost accounting is not integrated.
- A real authenticated owner workflow for job controls and a full scheduled-task-to-AI-plan run still need end-to-end acceptance testing. Push notifications remain incomplete.
- Owner Executive Director still does not make verified repository changes or execute external tools.
- Personal Director and Owner Executive Director have separate sessions/entry points, but full model/tool/permission and memory-isolation acceptance is incomplete.
- GitHub App/OAuth credentials and per-user repository grants are not configured.
- Project environment records are metadata only; no isolated code runner, preview runtime, or approval-gated promotion pipeline exists.
- Brevo is not configured on either Worker. Public registration and email recovery remain closed. The `oqvarento.eu.org` zone is pending and Cloudflare Email Sending is not configured for arbitrary public recipients.
- Payment collection, subscriptions, deposits, withdrawals, and payouts are not connected to a verified provider. The ledger remains simulation/accounting-only.
- Video generation, character animation, live audio/video, media storage/transcoding, and provider-backed moderation are not complete.
- Data export/deletion, retention automation, incident response, and full cross-tenant IDOR coverage still need implementation and acceptance tests.
- Production currently has zero user accounts and zero owner memberships. The owner bootstrap helper is live at https://oq-varento-core.sotakofficial1.workers.dev/owner/bootstrap-helper. The owner must execute its generated SQL in the production D1 console and choose their password at https://oq-varento-core.sotakofficial1.workers.dev/owner/setup. Never send bootstrap tokens or passwords in chat.

## In progress — PR #11

- Adds owner-authenticated job list and per-job event timeline APIs.
- Adds safe pause/resume/cancel controls for queued jobs; running tasks cannot be cancelled mid-inference.
- Adds an owner dashboard section to inspect job status/history and operate permitted controls.
- PR #11 is awaiting CI and has not been deployed.

## Next execution order

1. Complete the post-merge Staging/Production smoke run and validate owner job controls and one disposable scheduled task end-to-end on Staging.
2. Add a true isolated project sandbox and least-privilege GitHub App/OAuth repository grants, followed by CI evidence, exact-payload approvals, promotion, and rollback.
3. Build complete responsive user and owner chat experiences from the approved reference designs, preserving identity, memory, tool, and data isolation.
4. Integrate provider-backed multimodal, media, voice, email/calendar/browser and model-router capabilities.
5. Add measured provider-cost accounting before enabling budget enforcement; then finish payment, privacy, retention, incident response, and tenant-isolation acceptance testing.

A successful build is not a completed product. A deployed Worker is not proof every feature works. Only tested, provider-backed behavior may be marked complete.
