# OQ VARENTO — verified project status

Last checked: 2026-12-25

## Live infrastructure and releases

- Repository: https://github.com/sotakofficial/OQ-VARENTO
- Production Worker: https://oq-varento-core.sotakofficial1.workers.dev
- Staging Worker: https://oq-varento-staging.sotakofficial1.workers.dev
- Production D1: `oq-varento-core` (`909286da-a8ee-4883-bd5f-8e6db2e02839`)
- Staging D1: `oq-varento-staging` (`18e957dd-af51-4500-a2e0-e7c6571abc7b`)

Latest Worker releases remain:
- Staging deployment `5498760a-8eda-4254-83a9-9384ccbc7393`, version `fa3f1070-2adc-4fc4-9fcb-ef389c3aa9cd`, 100% traffic.
- Production deployment `e2320b98-5ebc-4865-8899-51e0fabaca6a`, version `2ccc3211-ea45-47d1-9d96-81ae014db32c`, 100% traffic.
- Both releases passed post-deployment smoke tests in GitHub Actions run `51714578732`.

## Database verification

Migrations 16–20 are recorded and applied in both D1 databases.

Migration 20, `durable_agent_runtime_control_plane`, was applied to staging first and then production. Post-application read-back confirmed:
- `agent_runtime_controls`, `agent_jobs`, and `agent_job_events` exist in both databases.
- The migration 20 record exists in both databases.
- The default tenant runtime row exists in both databases.
- Defaults: emergency stop disabled (normal operating state), max parallel agents 3, monetary daily budget not configured (zero), and external-action approval required.

Migration 20 adds a durable schema foundation, not a functioning queue consumer. The Worker does not yet enforce these runtime controls or consume durable jobs. No live feature claim is made for background execution or kill-switch enforcement.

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

## Not yet complete / blocked

- Owner Executive Director still produces plans; it does not yet make verified repository changes or execute external tools.
- User Personal Director and Owner Executive Director have separate sessions/entry points, but the full model/tool/permission and memory isolation acceptance suite is incomplete.
- Durable job tables now exist, but no background queue consumer, lease recovery loop, pause/resume/cancel APIs, or push notifications are integrated.
- Runtime kill-switch, concurrency and monetary budget settings are stored but not yet enforced by the Worker. The existing hard safety restrictions remain in effect.
- GitHub App/OAuth credentials and per-user repository grants are not configured.
- Project environment records are metadata only; no isolated code runner, preview runtime, or approval-gated promotion pipeline exists.
- Brevo is not configured on either Worker. Public registration and email recovery remain closed. The `oqvarento.eu.org` zone is pending and Cloudflare Email Sending is not configured for arbitrary public recipients.
- Payment collection, subscriptions, deposits, withdrawals, and payouts are not connected to a verified provider. The ledger remains simulation/accounting-only.
- Video generation, character animation, live audio/video, media storage/transcoding, and provider-backed moderation are not complete.
- Data export/deletion, retention automation, complete incident response, and full cross-tenant IDOR coverage still need implementation and acceptance tests.
- Production currently has zero user accounts and zero owner memberships. The owner bootstrap helper is live at https://oq-varento-core.sotakofficial1.workers.dev/owner/bootstrap-helper. The owner must execute its generated SQL in the production D1 console and choose their password at https://oq-varento-core.sotakofficial1.workers.dev/owner/setup. Never send bootstrap tokens or passwords in chat.

## Next execution order

1. Integrate and test the durable job consumer, lease/retry recovery, pause/resume/cancel, hard kill-switch and budget/concurrency enforcement.
2. Configure GitHub App/OAuth with least-privilege repository grants, isolated branch/sandbox execution, CI evidence, exact-payload approvals, promotion and rollback.
3. Build the complete responsive user and owner chat experiences from the approved reference designs, with strict separation of identity, memory, tools and data.
4. Complete provider-backed multimodal, media, voice, email/calendar/browser and model-router integrations.
5. Finish payment, privacy, retention, incident response and tenant-isolation acceptance testing.

A successful build is not a completed product. A deployed Worker is not proof every feature works. Only tested, provider-backed behavior may be marked complete.
