# OQ VARENTO — verified project status

Last checked: 2026-12-26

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

## User login interface update (PR #17 merged and deployed to Staging)

- Added a dedicated Arabic RTL user login route at `/login`, visually based on the supplied reference: warm light page background, white rounded credential card, centered brand mark/title, accessible email/password fields, password visibility toggle, dark primary submit button, separator, provider-style rows, and account-creation link.
- Login submits to the existing `/api/user/auth/login` endpoint and redirects to `/app#userChatPanel` only after the API confirms success. The existing authentication and session implementation was not bypassed or replaced.
- Google, Apple, and SAML rows are visibly marked as coming soon and disabled because no verified identity-provider integrations are configured. Password recovery is shown as unavailable until a verified email delivery flow is configured. No fake authentication actions were added.
- Public navigation and homepage now link to `/login`. Automated runtime rendering coverage was added. This change is not deployed; PR CI and Staging validation remain required.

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


## 2026-12-25 follow-up — owner assistant persistence

- PR #12 merged: D1 migration 0021 adds tenant- and owner-scoped owner-assistant conversations/messages; authenticated history/list and message persistence; UI restores the latest conversation after reload. Regression tests cover source-level scope and composite-FK/trigger protections.
- PR #13 merged: ownerSession now selects the membership tenant_id required by the persistent conversation endpoints. Its CI run 51804798056 passed the syntax/type/Vitest/Worker runtime job. Staging/production smoke jobs were skipped on the pull-request event.
- Migration 0021 was read back in Staging D1 (schema_migrations: version 21, owner_assistant_persistent_conversations). Production D1 was not changed.
- Staging Worker was updated to commit 0dc30e71ac07861d418c2431937a1013a2702345. Cloudflare read-back confirms the active deployment is 100% on version 04e40a58-4217-49cf-b233-ca2672fc3c7e, with AI and Staging D1 bindings and observability enabled. Production remains unchanged.
- A live authenticated owner conversation round-trip and cross-account negative test have not yet been performed. Do not mark owner chat acceptance complete until those tests pass.
- Remaining product gaps in docs/REQUIREMENTS.md remain open; in particular, there is still no repository-editing executor, isolated code sandbox, approval/promotion pipeline, live payments, or provider-backed multimodal stack.


## 2026-12-25 follow-up — owner assistant isolation acceptance

- PR #14 is open and not merged. It adds Worker runtime tests for owner-authenticated conversation listing, tenant/owner query scoping, unknown conversation rejection, and unauthenticated GET/POST rejection. Do not treat these tests as accepted until the PR CI run passes and the change is merged.
- GitHub connector did not return a workflow run for PR #14 at the time of this check. The main branch remains at the prior documentation commit; no Staging or Production deployment was made for PR #14.
- Issue #15 tracks the remaining authenticated Staging acceptance: real owner message/reply round-trip, reload/history restoration, negative foreign-conversation read, second-owner tenant isolation where available, unauthenticated checks, and quota rollback behavior.
- The Cloudflare API connector can manage account resources but cannot invoke the public Worker hostname from its execution environment. Do not report public Worker smoke checks as passed based on that connector.
- Work scope is restricted to OQ VARENTO until its completion. No other project/repository is to be modified as part of this work.


## 2026-12-25 follow-up — owner assistant isolation tests merged

- PR #14 was merged to main as `bdf3f742391364800b348318a7fc342651ee60d7` after GitHub Actions run `51805489286` completed successfully. The syntax job passed dependency install, TypeScript typecheck, Vitest, Staging Worker syntax, production Worker preparation/syntax, and Worker runtime tests.
- Staging and Production smoke jobs were skipped because this was a pull-request CI run. PR #14 changes tests only; it does not change Worker runtime code, so no Worker deployment was performed.
- The tests now exercise authenticated owner conversation listing with tenant/owner query binding, unknown conversation rejection, and unauthenticated GET/POST rejection. These are mocked Worker runtime tests, not a live authenticated browser/database round-trip.
- Issue #15 remains open for live Staging acceptance using a real owner session and cross-owner/cross-tenant negative checks. Do not mark the owner assistant end-to-end acceptance complete until those checks pass.


## 2026-12-25 follow-up — media storage prerequisite

- Checked the Cloudflare account R2 API. R2 is not enabled for this account; Cloudflare returns error 10042 and requires enabling R2 in the Cloudflare Dashboard before bucket provisioning is available.
- No R2 bucket or R2 Worker binding was created. No storage charge or production change was initiated.
- Until R2 is enabled and a private Staging bucket is provisioned, user/owner file uploads cannot be safely accepted as durable attachments. The current owner chat file picker is preview-only and sends text only; the API explicitly reports text-only modalities.
- Next media-storage gate: enable R2 in the account dashboard, create a private Staging bucket, bind it only to Staging, implement tenant-scoped upload/download authorization and size/type limits, then test object isolation and deletion before considering Production.


## 2026-12-25 follow-up — owner assistant send-path test merged

- PR #16 was merged to main as `44195e5d266a59a92c43cb7f455ea78199116f11` after GitHub Actions run `51805932169` passed the complete syntax job: dependency install, TypeScript typecheck, Vitest, both Worker syntax checks, production Worker preparation, and Worker runtime tests.
- The added Worker runtime test drives an authenticated owner POST request with a deterministic AI stub, verifies the returned conversation ID/reply, and checks that both user and assistant message inserts carry the authenticated Staging tenant and owner IDs.
- Staging and Production smoke jobs were skipped because this was a pull-request event. PR #16 changes tests only; no Worker deployment was performed.
- This is mocked runtime coverage, not a live Cloudflare AI/D1 round-trip. Issue #15 remains open for live authenticated acceptance.

## 2026-12-25 follow-up — login coverage across both applications and environments

- Extended the dedicated Arabic `/login` experience to both Staging and Production Worker source so the user website and installable user PWA share the same entry point; the existing `/app` embedded login remains supported.
- Kept the owner application login separate at `/owner`, with its own `/api/auth/login` and owner-scoped session. The user application continues to use `/api/user/auth/login` and a separate user session cookie.
- Disabled the owner password-recovery control with an explicit unavailable state while Brevo credentials are absent. The previous UI exposed a recovery form even though the API necessarily returned `email_service_not_configured`.
- Added Worker runtime coverage for both Workers: dedicated login route, embedded `/app` login, owner login page, unavailable recovery state, cross-origin rejection on both login APIs, and unauthenticated session checks.
- PR #17 is merged and CI passed. Staging is deployed as recorded above; PR-event smoke jobs were skipped and the public Worker URL could not be exercised from the connector/web runtime. Real authenticated browser acceptance remains open. Production has not been deployed or changed.

## 2026-12-25 follow-up — owner approval lifecycle (implementation pending CI)

- Corrected the owner approvals list to bind the authenticated session tenant rather than a fixed Staging/Production tenant identifier.
- Added authenticated, origin-checked approval creation with bounded JSON payloads and audit events.
- Added tenant-scoped, conditional approve/reject decisions with actor attribution and audit events. These endpoints record decisions only; they do not execute repository, payment, publishing, deletion, or other external actions.
- Added Worker runtime tests for tenant binding, request creation, decision audit, non-execution semantics, malformed input, and unauthenticated access.
- This source change is not deployed until CI passes and the Staging database/runtime behavior is validated.


## 2026-12-25 follow-up — owner approvals workflow

- PR #18 merged as `2bb18228f913d95967fa87d0fe4552f1c12c486c`.
- Added tenant-bound approval listing, bounded approval request creation, and conditional approve/reject decisions. Every request/decision writes an audit event with the authenticated actor.
- Added owner dashboard rendering for approval requests and approve/reject controls. Approvals only record a decision and explicitly return `execution: not_executed`; no external action is triggered by approving a request.
- CI run `51809943827` passed typecheck, Vitest, Staging/Production Worker syntax, and all Worker runtime tests. The earlier run failures were fixed before merge.
- Main push CI run `51810039765` completed successfully: syntax/runtime suite, Staging smoke (health/database, registration/PWA, owner route protection), and Production smoke (health, homepage/PWA manifest, owner API protection) all passed.
- Deployed PR #18 to Staging only: deployment `f657e602-2040-47c7-81f1-86499b133f55`, version `1467d74c-8e46-4c18-9d61-bb71b30e3236`, 100% traffic. Read-back confirmed D1 and AI bindings, compatibility date, observability, and `*/5 * * * *` Cron schedule are preserved. Production was not changed. Cloudflare deployment read-back confirms Production remains deployment `e2320b98-5ebc-4865-8899-51e0fabaca6a`, version `2ccc3211-ea45-47d1-9d96-81ae014db32c`, at 100% traffic.
- Staging D1 schema read-back confirmed the approvals and audit_events columns required by the new endpoints. No approval records were created during schema verification.
- Remaining: live authenticated approval creation/decision round-trip, real-owner browser acceptance, and an exact-payload execution/promotion/rollback pipeline. Approvals are not a substitute for an execution engine.


## 2026-12-25 follow-up — owner tenant isolation hardening

- PR #19 merged as `8e040ec912d87c45b9e0e40fc3f794e4f8dff71f`.
- Owner session validation now follows the tenant ID stored on the authenticated session membership rather than comparing it to a fixed environment tenant literal.
- Owner dashboard and operations APIs now bind the authenticated tenant across summary, runtime controls, jobs, agents, tasks, approvals, wallet, audit, managers, projects, environments, manager access, and workspaces. Owner-created records and their audit events use the same tenant ID.
- Added regression coverage across both Staging and Production Worker source for tenant-scoped reads and creation writes, including SQL placeholder/bind-count checks. Also protected the public environment preview route from accidentally depending on an owner session.
- CI run `51810980758` passed dependency install, typecheck, Vitest, Staging/Production Worker syntax, and all Worker runtime tests. Main push run `51811072391` completed successfully: syntax/runtime, Staging smoke (health/database, registration/PWA, owner route protection), and Production smoke (health, homepage/PWA manifest, owner API protection) all passed.
- Deployed to Staging only: deployment `6d1a1f7c-7eb8-42ac-b2fd-a5592442e5c8`, version `51231f8d-5469-46d2-a089-56647d4b4ca7`, 100% traffic. Read-back confirmed AI/D1 bindings, compatibility date, observability, and the five-minute Cron schedule were preserved.
- Production remains unchanged at deployment `e2320b98-5ebc-4865-8899-51e0fabaca6a`, version `2ccc3211-ea45-47d1-9d96-81ae014db32c`, 100% traffic.
- Remaining acceptance: real multi-owner tenant login/selection and authenticated cross-tenant browser tests. Owner login/bootstrap still provisions the environment's primary owner tenant; this PR hardens session-bound API scope but does not by itself finish tenant onboarding or membership switching.


## 2026-12-25 follow-up — owner dashboard browser script repair

- PR #20 merged as `4b3eb6b2142b0e6038b64a15dbce797321853541`.
- A browser-level script syntax test exposed malformed JavaScript in the owner dashboard's approval section and nested HTML attribute quoting in dynamically inserted runtime/job panels. Reworked the approval buttons and preserved attribute escaping in the injected sections.
- Scoped owner password-change audit events to the tenant on the authenticated session.
- Added a regression test that fetches the owner dashboard from both Worker variants and parses its inline JavaScript with the JavaScript engine. CI run `51812016427` passed all 54 Worker runtime tests, typecheck, Vitest, and both Worker syntax checks; Staging and Production smoke suites also passed.
- Deployed to Staging only: deployment `1ef63b25-3501-45b2-bf02-49ac41b486c0`, version `17a8f410-79c8-4642-ab83-fdd0987d1e42`, 100% traffic. Staging smoke passed. Read-back confirms D1/AI bindings, observability, compatibility date, and five-minute Cron schedule preserved.
- Production remains unchanged at version `2ccc3211-ea45-47d1-9d96-81ae014db32c`.
- This fixes a client-side parse defect that Worker syntax checks alone did not detect; future dashboard edits must keep the inline-script parser test.


## 2026-12-25 follow-up — application-wide browser script audit

- PR #21 merged as `011edc10ebebcdde20e44c4ce0bfcd35c43be0c9`.
- Added automated inline-JavaScript parsing for the main user and owner surfaces on both Worker variants: `/login`, `/app`, `/owner`, `/owner/assistant`, `/owner/managers`, `/owner/agents`, and `/owner/treasury`.
- This caught a real browser syntax defect in the owner agents page: newline escapes in the task result string were emitted as literal line breaks inside a JavaScript string. Corrected the Staging and Production Worker sources.
- CI run `51812618021` passed all 55 Worker runtime tests, typecheck, Vitest, and both Worker syntax checks.
- Deployed to Staging only: deployment `d88c8271-71d2-430e-896c-7037ddc0963f`, version `0036a836-975c-4a5f-b93a-1fdfa84e383e`, 100% traffic. Cloudflare read-back confirms the active version. Staging smoke passed, and Production read-only smoke passed (health, homepage/PWA manifest, owner API protection). Production was not deployed or changed.
- The browser script parser test is now a required regression guard; Worker syntax alone is insufficient for scripts embedded inside HTML string constants.


## 2026-12-25 follow-up — verified user chat runtime coverage

- PR #22 merged as `5ee744c494b3637230874911e0c12912e5c270c2`.
- Added Staging and Production Worker runtime tests for verified user chat: tenant/user-bound conversation creation, user and assistant message persistence, unauthenticated rejection, cross-origin rejection, foreign conversation 404, quota denial without inference, and AI failure reservation release.
- CI run `51813039285` passed all 58 Worker runtime tests, typecheck, Vitest, and both Worker syntax checks. This PR changed tests only; no Worker deployment was required.
- User chat remains text-only. Attachments, image/audio processing, and multi-model routing are not implemented. Real authenticated user browser acceptance is still pending.


## 2026-12-25 follow-up — viewer role write restriction

- PR #23 merged as `89960801834386b6c5c806b2a571e0583d2dcd06`.
- Viewer-only user memberships can no longer create/send user chat messages; the API returns 403 `read_only_role` before conversation creation or AI inference. Owner/admin/member roles retain existing chat access.
- CI run `51813287876` passed 59 Worker runtime tests, typecheck, Vitest, and both Worker syntax checks.
- Deployed to Staging only: deployment `00902340-aacf-4266-aade-7042a762a901`, version `a4d3e514-106f-4bb0-bfa8-3f7f1268c0d7`, 100% traffic. Staging smoke passed, and Production read-only smoke passed. Production remains unchanged at version `2ccc3211-ea45-47d1-9d96-81ae014db32c`.


## 2026-12-25 follow-up — user data export

- PR #24 merged as `11b85207775b0cc9770c775d7ea844ae09c9a9a0`.
- Added authenticated `GET /api/user/data-export` to export the user's profile, memberships, conversations, and messages. All export queries bind the authenticated user ID. Password hashes, authentication sessions, verification tokens, and provider secrets are excluded; response is marked no-store and downloaded as JSON.
- CI run `51813819458` passed 61 Worker runtime tests, typecheck, Vitest, and both Worker syntax checks. Main push run `51813929161`: syntax/runtime and Staging smoke passed; Production read-only smoke passed (health, homepage/PWA manifest, owner API protection).
- Deployed to Staging only: final verified deployment `ac0fc62b-7b47-4b5c-b40b-4ab8b8885850`, version `52c3d10e-bb11-40cc-be9c-912a34068ef7`, 100% traffic. Cloudflare read-back confirms AI/D1 bindings, compatibility date, persistent logs/traces, and five-minute Cron preserved. Production remains unchanged.
- Account deletion, retention automation, and deletion/export audit workflow remain open; export is not deletion.


## 2026-12-25 follow-up — user password change and authentication release

- PR #25 merged as `69c1ec3d96ddc26fa1acaad4b6fc371f10831972`.
- Added authenticated user password change at `POST /api/user/auth/change-password`. It requires the current password, validates confirmation and 6–128 character bounds, updates the password hash, revokes the user's other active sessions while retaining the current session, and writes a tenant-scoped audit event.
- Added the change-password form to the authenticated user app. The dedicated Arabic `/login` page retains the white rounded-card / purple-focus / dark submit layout; Google, Apple, and SAML remain visibly disabled until their identity providers are configured. Password recovery remains unavailable until verified email delivery is configured.
- CI PR run `51848722813` passed TypeScript, Vitest, Staging/Production Worker syntax, and Worker runtime tests. Main push run `51848805474` passed syntax, Staging smoke, and Production read-only smoke.
- Deployed to Staging only: deployment `aa4a28f8-e661-4eba-be31-2487b21e9b9f`, version `1cd5f02f-8ff7-4e84-9b50-5476aa9079ba`, 100% traffic. Cloudflare read-back confirms AI and Staging D1 bindings, compatibility date, and persisted logs/traces. Production Worker and database were not modified.
- The earlier PR checks failed because the runtime test file had duplicate test blocks and duplicate fixture declarations; the duplicate sections were removed, leaving 55 uniquely named runtime tests. The corrected PR check passed.
- Remaining authentication acceptance: real authenticated owner/user browser sessions and cross-tenant live checks still require a valid test account; automated mocked runtime and public health smoke do not replace that acceptance.


## 2026-12-25 follow-up — user password recovery

- PR #26 merged as `678dbae034aaee9e51181b73eb5bab2e41d33fc6`.
- Added `POST /api/user/auth/forgot-password` and `POST /api/user/auth/reset-password` for verified user accounts. Recovery codes are one-time, six digits, expire after 10 minutes, are limited to three requests per user/hour and five validation attempts, and do not disclose whether an account exists.
- Successful reset updates the password hash, revokes all active sessions, and records a tenant-scoped audit event. The Arabic login page now has a working recovery form.
- CI PR run `51849148282` passed TypeScript, Vitest, both Worker syntax checks, and 60 unique runtime tests. Main push run `51849224569` passed syntax, Staging smoke, and Production read-only smoke.
- Deployed to Staging only: deployment `572680cd-7543-435a-92a9-fa69e0f11c9d`, version `d616ce4d-8bc1-40f4-8c6c-ac0a527a0ac8`, 100% traffic. AI and Staging D1 bindings and persistent observability remain configured. Production unchanged.
- Email recovery intentionally returns `503 email_service_not_configured` until the Cloudflare Staging Worker has `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` secrets configured. The code path is implemented and tested; live email delivery is not yet available.


## 2026-12-25 follow-up — owner-wide operating directives

- PR #28 merged to `main` as commit `1e3561c2478868b044d364183f7ab03e0786bf70`; it consolidates the owner app/chat work previously tracked in PR #27.
- CI run #248 passed: TypeScript type-check, Vitest, Staging Worker syntax, generated Production Worker syntax, and all 73 Worker runtime tests.
- Main-push smoke checks passed for both Staging and Production health/route protections. These are smoke checks, not a full browser acceptance test.
- Migration 0022 is applied to the Staging D1 database only. Verification confirmed migration version 22, the `owner_directives` table, and both membership-scope triggers.
- Staging Worker `oq-varento-staging` version 118 is active at 100% traffic. The owner assistant is explicitly labeled `OWNER EXECUTIVE AI MANAGER` to distinguish it from the separate personal assistant in the user app. The upload preserved the existing AI and D1 bindings; the existing five-minute Cron schedule and observability settings remain configured.
- No Production Worker code or Production D1 schema was changed.
- Remaining acceptance: sign in to Staging as the owner and exercise directive creation, listing, revocation, and a queued manager/employee task to verify the active instruction appears in its model context. Direct browser access from this session was unavailable, so do not mark that interactive acceptance as complete.
- Important limitation: agent jobs still produce plans with `execution_scope: plan_only`. The directive system distributes owner instructions to planning contexts; it does not yet give employees a real repository/file/browser executor or guarantee compliance through a deterministic action-policy gate.


## 2026-12-26 — Staging GitHub execution bridge (PR pending)

- Added tenant-scoped project-to-repository connections (migration 0023) and an owner-authenticated API to connect a project to a GitHub repository.
- Scheduled tasks for connected projects can use the Worker AI binding to propose bounded full-file changes, create a dedicated branch, commit changes, and open a GitHub Pull Request.
- The executor excludes CI workflows, secrets, environment files, dependency lockfiles, and build/vendor directories; it limits changed files and payload sizes.
- It does not merge or deploy. GitHub Actions pull-request checks and human review remain required.
- Runtime prerequisite: a Cloudflare Worker secret named `GITHUB_TOKEN` with least-privilege Contents read/write and Pull requests read/write access to the selected repository. The token is not stored in D1 or returned by the API.
- This is currently a Staging-only change. Migration 0023 and the Worker code must pass CI, then migration 0023 must be applied to Staging. A disposable end-to-end task is required before claiming repository execution is operational. Production remains unchanged.


## 2026-12-26 — GitHub execution bridge deployed to Staging

- PR #35 merged to main as `37a602a45d494173aa630c5ba4afaf5d4b07d2d1`.
- Main CI run `51856959391` passed syntax, typecheck, Vitest, Worker runtime tests, Staging smoke, and Production smoke.
- Staging D1 migration 0023 (`project_scoped_github_execution_targets`) was applied and read back successfully.
- Staging Worker version 123 is deployed at 100% traffic; Cloudflare read-back confirms the deployment and the existing five-minute Cron trigger. Production Worker and Production D1 were not changed.
- The new executor creates a bounded branch/commit/Pull Request for a task when its project has an enabled GitHub repository connection. It never merges or deploys.
- **Execution remains gated:** Staging currently has no Worker secret named `GITHUB_TOKEN` and no project repository connections. The owner API therefore returns `github_token_not_configured` until a least-privilege GitHub fine-grained token is added as a Cloudflare Worker secret. Do not mark autonomous repository edits operational before configuring that secret, connecting a project repository, and passing a disposable end-to-end task plus PR CI.
- Existing eight seeded tasks have no durable queue jobs; they are not automatically dispatched by the new executor. Only tasks with durable jobs are eligible.


## 2026-12-26 — Manager-first execution pipeline deployed to Staging

- PR #38 adds an AI manager preflight: the assigned manager must return an explicit `delegate` decision, employee instructions, acceptance criteria, and risks before the employee agent runs. Clarification/block decisions stop the task and are recorded in the durable job timeline.
- PR #39 routes the owner's manual Run Next action through the same scheduled manager-first pipeline; the legacy duplicate path that bypassed manager review was removed. Plan-only completion now moves manager assignments to `blocked`, not a misleading `running` state.
- Both PRs passed CI before merge. Main CI run `51858121094` passed typecheck, Vitest, Worker runtime tests, Staging smoke, and Production smoke.
- Staging Worker version 125 is deployed at 100%; deployment read-back confirmed. Production Worker and Production D1 remain unchanged.
- A disposable Staging E2E task ran through the five-minute Cron: manager `مدير النظام` returned `delegate`, selected the software engineer, supplied instructions and acceptance criteria, and the employee generated a plan. The task/job finished successfully in `plan_only` scope and remained blocked; no code files, Pull Requests, or deployments were created by this test.
- **Still gated:** the Cloudflare Worker currently has no `GITHUB_TOKEN` secret and there are zero project repository connections. Therefore real repository edits and PR creation have not yet been exercised end-to-end. Add a least-privilege GitHub fine-grained token as the Staging Worker secret `GITHUB_TOKEN`, then connect a project repository in Owner → Managers → GitHub repository connection, and run a disposable implementation task. Never paste the token into chat, D1, or the repository.


## 2026-12-26 — GitHub executor hardening and readiness UI

- PR #41 adds exact-context patch operations for large files; the model receives bounded source snippets and the Worker applies only unique exact `old_text` matches to the full file. Repository content is explicitly treated as untrusted data.
- PR #42 checks proposed new-file paths against the complete Git tree and expands supported source formats. Production Worker files/configuration, workflows, secrets, and dependency lockfiles remain excluded.
- PR #43 adds a boolean-only GitHub credential readiness signal to the owner repository panel. The API never returns the secret value.
- Staging Worker version 127 is deployed at 100% traffic after PR #43 CI and Staging smoke passed. Production remains unchanged.
- The GitHub executor can create a bounded branch/commit/Pull Request for a connected project, including targeted edits to the large Staging Worker source. It still requires a configured Worker secret and project connection before a real repository task can run.
- Current live Staging secret read-back is empty (`secret_names=[]`); no project repository is connected. The owner panel should therefore show GitHub as not configured. No repository-write end-to-end test has been claimed.
- Manager→employee plan-only E2E remains verified on Staging as described above. Production code and D1 have not been changed.


## 2026-12-26 — Personal Director and Staging Worker v128

- PR #45 adds user-owned Personal Director tasks with tenant/user-scoped list and status APIs, a separate task event ledger, and task creation from the personal chat only on explicit user requests. The personal task store is separate from owner workforce tasks and manager assignments.
- PR #47 adds browser-native Egyptian Arabic speech-to-text to the user PWA. Speech is converted locally to text; audio is not uploaded or stored by this feature.
- The Owner Executive Director remains embedded in both `/owner/assistant` and the owner control-center PWA at `/owner/app`. Owner chat continues to support discussion, explicit execution requests, task dispatch, and permanent directives; the owner PWA manifest now launches the control center.
- Migration `0024_personal_director_tasks.sql` is applied to Staging D1 and recorded as migration 24. Both personal task tables and their ownership columns were read back successfully.
- Staging Worker v128 is deployed at 100% traffic from main commit `262de051ede5453c246d4fead92fc07d905c1bd3`. The deployment retains only the existing AI and Staging D1 bindings. Production Worker and Production D1 are unchanged.
- CI main run `51861306392` passed type-check, Vitest, Staging/Production syntax, Worker runtime tests, and Staging smoke checks. Additional personal API smoke checks are added in the follow-up workflow change below.
- Employee dispatch and scheduled processing now require agent status `active`; planned agents are no longer treated as ready employees. Currently only the software engineer record is active. Other specialist agents remain planned until their capabilities and integrations are actually provisioned.
- Real repository-writing remains blocked: Staging Worker secret `GITHUB_TOKEN` is absent and `project_repository_connections` has no connected repository. Do not claim that the GitHub executor has created a real PR from a scheduled employee task.
- Public registration/email recovery, media uploads, video generation, live audio/video, real payments/withdrawals, and full autonomous multi-agent execution remain disabled or incomplete. No Production promotion occurred.


## 2026-12-26 — Owner approval gate and Personal Director task actions (Worker v129)

- PR #50 adds a one-time, tenant-scoped owner approval gate before any scheduled GitHub repository branch/commit/Pull Request write. The approval is bound to task text, project, repository owner/name, base branch, assigned manager, employee, and manager instructions; scope changes invalidate it.
- Pending repository-write approval blocks the task/job/manager assignment. Owner approval requeues that same task for the scheduled worker; rejection cancels the queued job. The approval is marked consumed only after a Pull Request is successfully created. Approval decisions and queue transitions are audited.
- Migration `0025_repository_write_approval_consumption.sql` is applied to Staging D1 and recorded as migration 25. The `approvals.consumed_at` column and lookup index were verified.
- PR #51 extends the Personal Director to update the status of an existing personal task only on explicit user intent. It receives task IDs from the user's own tenant-scoped task context and writes an append-only status event.
- Staging Worker v129 is deployed at 100% from main commit `82e81c5a5382b8c507165cd6160ecbdca2058c8b`. PR #50 and #51 CI passed; main CI run `51862737069` passed type-check, Vitest, staging/production syntax, Worker runtime tests, and Staging smoke checks before the v129 deployment.
- Owner Executive Director now receives a tenant-scoped live snapshot of managers, employees, projects, recent tasks, environments, repository connections, feature flags, runtime controls, and whether the GitHub secret is configured.
- A disposable Staging task was processed by the real five-minute scheduled Worker v129. The Executive Manager returned `delegate`, selected the active software engineer, and recorded instructions, acceptance criteria, and risks. Before any GitHub API write, the Worker created a pending `repository_write` approval bound to the task/project/repository/base branch/manager/employee/instructions, then blocked the task, job, and manager assignment. The approval remained pending and unconsumed; no branch, commit, or Pull Request was created. Temporary test connection/task/job/assignment/run/approval records were removed after verification; the audit event was retained. Staging still has no `GITHUB_TOKEN` Worker secret and no persistent project repository connection, so real repository edits remain blocked.
- Production Worker and Production D1 remain unchanged.


## 2026-12-26 — Manager-first repository approval E2E

- A temporary Staging-only task was picked up by the real `*/5 * * * *` scheduled Worker. The Executive Manager chose `delegate`, assigned the active software engineer, and recorded an explicit manager plan with acceptance criteria and risks.
- The Worker created a pending owner approval for `repository_write`, bound to the task text, project, repository owner/name, base branch, manager, employee, and manager instructions. It then set the task and manager assignment to `blocked` and the job to `succeeded` with `awaiting_owner_approval`.
- D1 read-back confirmed the pending approval was unconsumed and the job event log ended at `repository_write_approval_requested`. No GitHub branch, commit, or Pull Request was created.
- Temporary test connection, task, job, manager assignment, agent run, and pending approval were deleted. The audit event was retained; read-back confirmed zero remaining temporary tasks, connections, or approvals.
- The owner approval UI now gives a clear message when `GITHUB_TOKEN` is missing. Production remains unchanged.


## 2026-12-26 — Worker v130 specialist dispatch isolation

- PR #53 adds Worker runtime acceptance tests for Personal Director task-list authorization, tenant/user scoping, viewer write denial, task status updates and event audit records, invalid states, and missing/foreign task rejection. Its complete CI syntax job passed.
- PR #56 fixes employee selection in the Staging scheduler. A manager-assigned inactive, missing, or non-employee agent is no longer silently replaced; fallback selection is limited to active specialist employee roles and excludes Personal Director/System Director roles.
- Staging Worker v130 is deployed at 100% from the merged main source. Cloudflare read-back confirmed the active version/deployment.
- The real scheduled manager→employee→pending-approval E2E was verified on a disposable Staging task: the manager delegated to the active software engineer, created a task-scoped pending repository-write approval, and blocked execution before any branch/commit/PR. Temporary test rows were removed and audit evidence retained.
- Main CI run `51863774681` passed TypeScript, Vitest, Staging/Production Worker syntax, Worker runtime tests, Staging smoke, and Production smoke after v130 deployment.
- Production Worker and D1 remain unchanged. GitHub real repository execution remains blocked until Staging `GITHUB_TOKEN` and a project repository connection are configured.


## 2026-12-26 — Staging Worker v131

- PR #60 improves the owner repository-approval panel: when `GITHUB_TOKEN` is missing, it now gives a direct Cloudflare Worker Secret setup instruction rather than a generic failure.
- Staging Worker v131 is deployed at 100% from merged main source; Cloudflare deployment read-back confirmed the active version.
- Current Staging Worker secret read-back is still empty (`[]`); no repository connection exists. Real GitHub PR creation remains blocked, and no token was requested or stored in chat.
- PR #60's syntax/type/Vitest/runtime checks passed. Its PR smoke jobs were skipped; a main push smoke run after v131 deployment is being used to verify the active Staging and unchanged Production public surfaces.
- Production Worker remains on its previous release; no Production deployment or D1 migration was made.


## 2026-12-26 — Personal Director delivery recovery (PR #65, Staging Worker v132)

- PR #65 preserves the user's message in the composer until `/api/user/chat` returns a successful response. The message is added to the visible transcript and the composer is cleared only after the API success check; a failed request leaves the user's text available for retry.
- Regression coverage checks the Staging and Production Worker source for this ordering.
- PR #65 merged as `947769641733e7bb14b1e1d1b6ffa5206967b105`.
- Main CI run `51864694492` passed typecheck, Vitest, Staging/Production Worker syntax, Worker runtime tests, Staging smoke, and Production read-only smoke.
- Staging Worker v132 was deployed at 100% from source commit `61d79fd6ce77e73b278158da9c813679ca5bd2f2`; deployment `b4547247-8e5e-4442-b231-19fb8368d97b`. Production Worker and D1 were not changed.
- Staging remains integration-gated: Worker secret list is empty, GitHub repository connection is absent, R2 is not enabled, and email/payment/media providers are not configured. Real repository writes, uploads, email delivery, payment settlement, video generation, and live streaming are not operational.


## 2026-12-26 — GitHub Pull Request CI monitoring (PR #70, Staging Worker v135)

- PR #70 adds a bounded five-minute scheduler poll for GitHub Pull Requests created by approved repository-write tasks. It reads each PR and its commit check-runs, records CI state transitions in the durable agent-job timeline and run output, and isolates individual PR polling failures so they do not stop other queued tasks.
- A task and manager assignment are marked completed only when the PR is merged and every observed check-run is completed with a successful/neutral/skipped conclusion. Pending or failed checks and closed-but-unmerged PRs remain blocked. The Worker never merges or deploys.
- PR #70 CI run `51865215622` passed TypeScript, Vitest, Staging/Production Worker syntax, and Worker runtime tests.
- Main CI run `51865282163` passed typecheck, Vitest, Staging/Production syntax, Worker runtime tests, Staging smoke, and Production read-only smoke.
- Staging Worker v135 is active at 100%; version `26bd8984-6b9a-4293-ba6a-5f5a47816c15`, deployment `edfb0b51-6cff-41ab-8d6e-ac103e6bbaa5`, source main commit `a29b1940e7b917b78fd21977df56965ab3fbe3ba`.
- The monitor safely no-ops until a Staging Worker secret `GITHUB_TOKEN` is configured. Cloudflare secret read-back is currently empty. No GitHub PR was polled against a live connected repository, so end-to-end CI status monitoring is implemented and tested with mocks but not yet verified against an actual project PR.
- Production Worker and Production D1 remain unchanged.


## 2026-12-26 — Staging Worker v136 GitHub execution safeguards

- PR #74 makes repository task execution idempotent: deterministic task-scoped branches, reuse of an existing open/merged PR on retry, and explicit refusal to silently replace a closed unmerged PR.
- PR #76 hardens the PR monitor: it checks the exact approved commit SHA, head repository/branch, and base branch before accepting CI completion; uses valid D1 terminal status `done`; cancels closed-unmerged PRs; marks merged PRs with failed checks as failed; and records audit outcomes.
- Staging Worker v136 is deployed at 100%; Cloudflare read-back confirms the active deployment. The main CI run after v136 deployment is pending its smoke result.
- The Staging Worker secret list is still empty (`[]`), so the real GitHub executor and CI poller remain gated; no repository-write E2E is claimed.
- Production Worker and D1 remain unchanged.


## 2026-12-26 — Staging Worker v137 and GitHub monitor hardening

- PR #79 merged as `cca4d7b76142a7cb961c400e1bc0b82de6107ca8`.
- The monitor now schedules oldest/least-recently-checked PRs first, refreshes the last-checked heartbeat without creating duplicate transition events, and requires at least one successful check-run before accepting CI success.
- Existing PR recovery now requires the exact repository, base branch, and recorded commit SHA to match the task-scoped Pull Request; unverified or mismatched PRs fail closed.
- Main CI run `51866871401` passed TypeScript, Vitest, Staging/Production Worker syntax, Worker runtime tests, Staging smoke, and Production read-only smoke.
- Staging Worker v137 is active at 100%; version `f9db35bc-962a-4984-baf0-9009d35ce451`, deployment `5945b128-7a0a-4189-a049-d7ebf9a64bce`, source main commit `d657a70c66c115821f5048ae5d37679aa48e7a41`.
- Staging Worker secret read-back remains empty; there is no configured project repository connection. Real GitHub task execution and live PR polling therefore remain gated, despite the executor and monitor code being deployed and CI-tested.
- Production Worker and Production D1 were not changed.

## 2026-12-26 — Staging Worker v148: conversational chat UX and resilient AI audit parsing

- PR #95 merged: owner and personal chat composers now support Enter-to-send, Shift+Enter for a newline, auto-resizing, and a visible thinking state. The owner chat's New Conversation control now starts a genuinely separate saved conversation; failed sends keep the draft available for retry. Runtime tests cover the rendered owner chat behavior and the personal chat interaction hooks.
- PR #97 merged: the read-only GitHub audit parser now extracts the first complete JSON object with quote/escape-aware brace scanning, handles model text-block arrays, requests shorter bounded reports, and retains strict fail-closed schema validation. A regression test covers fenced JSON surrounded by prose and trailing braces.
- PR #98 merged: both Wrangler configurations now pin SOURCE_COMMIT to reviewed main commit b6e62c9488c08fd5964cfe634cd8953abc400456, replacing the obsolete early-project SHA.
- Main CI run 51875138728 passed typecheck, Vitest, Worker syntax/runtime tests, Staging smoke, and Production read-only smoke. Main CI run 51875250170 also passed all syntax/runtime and Staging/Production smoke jobs after the source-pin configuration merge.
- Staging Worker oq-varento-staging is deployed at 100% traffic on version 148 (1639591a-f97d-473a-b953-bf02a3e4ff2c), deployment fd95cacc-d133-4384-8b29-87821190ddc3, from main commit beb897029c1e44db0cd54aba6248e1c840db371f. Cloudflare read-back confirms the AI binding, Staging D1 binding, pinned SOURCE_COMMIT, observability, and */5 * * * * Cron schedule.
- Staging D1 remains at migration 27. At the post-deployment read-back, it contained 5 queued and 3 succeeded agent jobs; 5 queued and 3 blocked tasks; 9 active and 2 planned agent records. One project repository connection exists.
- Staging Worker secret read-back is still empty (secret_names=[]). The connected repository executor and live Pull Request monitor remain blocked until a least-privilege GITHUB_TOKEN is added as a Cloudflare Worker secret. Do not paste the token into chat or D1.
- The previous read-only audit attempts failed with github_read_audit_invalid_ai_report. The v148 source contains the narrative-report fallback from commit 6663af5e32456db8d3b065fe42d62294afe7cd6b, but its SOURCE_COMMIT runtime pin still reads b6e62c9488c08fd5964cfe634cd8953abc400456. The pin is being refreshed before a provenance-corrected Staging upload. No successful post-v148 retry has been read back yet.
- Chat remains text-only at the server boundary. Owner attachment selection is local preview only; personal speech recognition converts Egyptian Arabic speech to text in the browser and does not upload audio. Live authenticated browser acceptance, cross-owner isolation acceptance, and actual user/owner chat round-trips remain required.
- Production Worker and Production D1 were not modified by these changes. Payment providers, R2 media storage, Brevo email, video generation, live audio/video, and production promotion remain blocked or incomplete.

- Follow-up correction: the first source-pin update omitted the final SHA character. Both Wrangler values are being corrected to the full 40-character commit SHA before the next Staging deployment; no new Worker version was uploaded from the malformed pin.


## 2026-12-26 — Staging v153 and authentication-audit hardening

This section supersedes earlier Worker-version and audit-status notes above.

- **Repository main:** a219607bb16beb0cd95532d9d492da9d1886c1b2 (PRs #101–#108 merged).
- **Staging Worker:** oq-varento-staging version **154**, deployed at 100% traffic. Current code includes hidden-reasoning disabled on all six GLM call sites (personal chat, owner chat, manager/employee planning, and audit); final-content-only extraction; structured JSON audit reports with schema validation, exact allowed evidence paths, and verbatim evidence excerpts; mandatory live-validation propagation; GitHub Contents API fallback; and route-targeted evidence selection for the actual owner/user login handlers and login-attempt SQL.
- **Staging source pin:** e5809808a76f446b1968d225c3e304325a2a6651 (full 40-character commit SHA). D1 and AI bindings are present; scheduled runner remains */5 * * * *.
- **Validation:** PR #107 CI passed TypeScript, Vitest, Worker syntax, and Worker runtime tests. Main CI run #446 passed its smoke jobs, but the Staging smoke began at 01:41:03Z, 18 seconds before version 154 was uploaded; therefore a post-v154 smoke run is still required and will be triggered by this documentation commit.
- **Production:** no Worker deployment, D1 migration, or production data mutation was performed. Production smoke checks were read-only.
- **Audit data hygiene:** earlier invalid audit outputs were invalidated and replaced with sanitized error records. A D1 read-back found zero reasoning or reasoning_content keys across the 38 current agent_runs records.
- **Authentication audit:** task stage-task-auth is queued for attempt 5 of 5 after earlier attempts were rejected for missing final content, unstructured output, incorrect live-validation state, incomplete source evidence, or selection of the audit selector's own keyword list instead of the real route handlers. No findings from those rejected runs are accepted. The current run must include the actual Worker login handlers, login-attempt SQL, and current D1 schema; the task must remain blocked for live validation even after a valid static report is produced.
- **Remaining integration blockers:** no Worker secrets are currently configured. GitHub write/private-repository integration still needs a securely provisioned GITHUB_TOKEN or GitHub App credential; email verification needs Brevo credentials; media storage needs an R2 bucket/binding; payment and live video/audio services still need provider configuration. These are not represented as completed features.



## 2026-12-26 — Personal and Owner chat experience update

- PR #112 merged as `a57c02c0f0513a5956573c6b304f1403341a6756`: personal assistant replies now render safe structured Markdown (paragraphs, headings, lists, quotes, inline emphasis/code, and fenced code), with per-reply copy and Arabic browser speech playback. A browser-native Arabic dictation control was added to the chat composer; only the transcript is sent to the server.
- PR #113 merged as `2ce4aca115e5cadc4f89360ca48548cddc348993`: Owner Executive Director chat now renders the same safe rich response structures and has copy and Arabic speech playback controls. Existing owner-side browser dictation remains available.
- Staging Worker `oq-varento-staging` is deployed at 100% traffic on version `08cb871e-da7c-4934-9a76-d87bc657ce94`, deployment `d7116306-9692-4bab-ba7d-3363ae8a0cbb`. Cloudflare read-back confirms Staging D1 and AI bindings, the pinned source variable, and Cron `*/5 * * * *`.
- Main CI run `51884924120` passed TypeScript, Vitest, Staging/Production Worker syntax, Worker runtime tests, Staging smoke (health/database, registration/PWA, owner route protection), and read-only Production smoke.
- Production Worker and Production D1 were not modified. The CI Production smoke is read-only and is not a Production deployment.
- Remaining acceptance: real authenticated user and owner browser conversation round-trips, device-level voice compatibility, and cross-account/tenant negative tests. Speech playback depends on browser Arabic voice availability; dictation depends on browser SpeechRecognition support. Neither feature provides live audio streaming, file upload, or server-side speech processing.


## 2026-12-26 — Personal Director opt-in memory and data portability

- PR #114 merged as `c600f80ce5a6fc9bfb71a5f307b138604ba40b62`. Added explicit, user-controlled Personal Director memories: users can list, save, and delete up to 50 entries (1,000 characters each). The assistant never auto-saves; only user-entered memories are injected into the signed-in user's own chat context.
- Migration `0028_personal_director_opt_in_memory` was applied to Staging D1 only. Read-back confirms both memory tables, owner indexes, tenant-membership guard triggers, and schema version 28. Initial memory/event counts are zero.
- PR #115 merged as `5d6853b0d881ea674b7a6661f618a1d425551fa6`. User data export v2 now includes Personal Director tasks, task events, explicit memories, and memory event metadata. It checks optional table existence so the older Production schema does not break.
- Staging Worker `oq-varento-staging` was uploaded after the merge at 100% traffic on version `df6a8259-deec-4222-a96d-87ce0c855619`, deployment `f0d1ca7c-b118-4a90-83e1-04355e68a178`; Cron remains `*/5 * * * *`. Upload returned success and Cloudflare read-back confirms the deployment and D1/AI bindings.
- CI run `51886494072` passed type-check, Vitest, both Worker syntax checks, all Worker runtime tests, Staging smoke, and read-only Production smoke. This run preceded the final upload; a documentation-only push is used to re-run smoke against the uploaded version.
- Production D1 was not migrated and Production Worker was not deployed. Real authenticated browser acceptance of memory save/use/delete and export download remains outstanding. Full account deletion, live audio streaming, file/image upload, and server-side speech processing remain incomplete.


## 2026-12-26 — Memory schema compatibility and Arabic input hardening

- PR #116 merged as `a1b1d6d2a131ba0da8fd72d4e186b81066e47c4a`. Personal Director chat now remains available on older D1 schemas without the memory table; memory endpoints return an explicit `503 memory_store_unavailable` until migration 0028 is present.
- The memory composer request limit is 4 KiB to support the full 1,000-character Arabic memory limit. The panel now clearly states that saved items may be included in AI request context when relevant.
- PR #116 CI run `51886872382` passed type-check, Vitest, Staging/Production syntax, and Worker runtime tests.
- Staging Worker was re-uploaded after merge: version `08cb871e-da7c-4934-9a76-d87bc657ce94`, deployment `d7116306-9692-4bab-ba7d-3363ae8a0cbb`, 100% traffic. Staging D1 remains at migration 28. No Production Worker or D1 changes.
- A main-branch smoke run after this upload is still required; real authenticated memory save/use/delete remains pending because no test user session was provisioned.


## 2026-12-26 — Owner mobile PWA, AI Live Studio scope, and Staging release

- PR #117 merged as `0f3e25b646bb04a22c96715856b52ca28de93fae`. The owner control panel now has its own authenticated PWA manifest with stable app ID `/owner/app`, scope `/owner/`, Arabic RTL metadata, standalone display, and a visible install action on the actual owner home screen. The button uses the browser's deferred install prompt when available and explains the Android Chrome menu fallback otherwise.
- Automated runtime acceptance covers both Staging and generated Production Worker source: owner manifest authentication, anonymous manifest denial, owner page manifest association, visible install control, fallback guidance, service-worker registration, and service-worker lifecycle response. PR CI passed all 134 Worker runtime tests plus type-check, Vitest, and both Worker syntax checks.
- PR #119 merged as `2f9138d91f97f7b58d5a7ca73f944fb62efd7d62`. Added `docs/AI_LIVE_STUDIO.md` and requirement LIVE-AI-01 to incorporate the user's separate AI livestream project into OQ VARENTO. It is approved scope, not an implemented feature. It remains disabled until a genuinely real-time, free media path passes security and device tests; no paid Stream input was created.
- PR #121 merged as `30bc07775688d9c00327ec2c17780559c5cdba5e`. Staging source provenance now points to the merged owner-PWA code commit `0f3e25b646bb04a22c96715856b52ca28de93fae`; Production's pin remains unchanged. The source-pin regression test now checks the two environments independently.
- Staging Worker `oq-varento-staging` was uploaded after PR #117 at 100% traffic: version `96d75c5e-1d59-440c-a767-bc57ca646ebb`, deployment `345e74c8-8f17-4c19-858a-be37f2c6b0d6`. Cloudflare read-back confirms the AI and Staging D1 bindings, `SOURCE_COMMIT` pin, and Cron `*/5 * * * *`.
- Staging observability is now enabled with 10% log/trace sampling, invocation logs persisted, and query strings redacted. Production settings were not changed.
- Main CI run `51945939768` passed TypeScript, Vitest, Staging/Production syntax, Worker runtime tests, Staging health/database/PWA/owner-protection smoke, and read-only Production smoke. This run occurred after the Staging upload.
- Read-only Staging D1 inspection confirms schema version 28, one user with one owner membership, 9 active agents and 2 planned agents. Tasks: 4 done, 3 blocked, 1 failed. Agent jobs: 7 succeeded, 1 failed. Two repository-write approvals remain pending.
- The blocked tasks are: Sandbox live validation required; owner dashboard and employee engine awaiting owner approval; the login security audit failed after repeated invalid structured AI reports. These must be resolved with real validation and approval, not by manually changing task status.
- Verified infrastructure blockers: Staging Worker has no secrets configured (including no `GITHUB_TOKEN`); R2 is not enabled in the account (Cloudflare returns the explicit enable-R2 requirement); Cloudflare Stream is not enabled and no live inputs exist. No paid media provider or billing was activated.
- **Owner phone installation:** use the Staging owner login, then open `/owner/app` and choose “تثبيت تطبيق لوحة المالك”; the Android fallback is Chrome menu → Install app / Add to Home screen. The PWA is network-only for private owner data. Physical Android installation and authenticated device acceptance are still pending.
- **Production:** no Production Worker deployment, Production D1 migration, paid service activation, or Production data mutation was performed.

### Remaining implementation gates

1. Provision the required GitHub credential securely (or a GitHub App) before enabling automated repository writes/private repository access; keep the existing approval gate.
2. Enable R2 only after confirming the account's free-tier eligibility and storage needs; otherwise use an explicitly approved free storage alternative.
3. Implement and test real image/file/audio input. The current Personal Director text chat and browser speech controls do not constitute server-side speech, file upload, or image understanding.
4. Complete the AI Live Studio transport decision under the free-only constraint; signaling alone is not media delivery and no multi-viewer live broadcast has passed.
5. Finish the owner dashboard/employee-engine approval-bound work, Sandbox live validation, and a successful security audit with source-backed findings.
6. Complete real authenticated Android and desktop browser acceptance before calling the owner PWA or whole product production-ready.


## 2026-12-26 — Master architecture and Phase 2 schema delivery

- PR #127 merged as `6b4b8ecf5cc735d7e441411d587463bb97a5570b`: master requirements MR-001–MR-084, system architecture, memory flows, target Monorepo layout, and the approved 46-provider catalog/conversational specifications are now on `main`. These are requirements/design artifacts, not feature-completion claims.
- PR #129 merged as `d0d93c0003a29f9efe72b0616f85e56ed73548cd`. It adds migration 0029, OpenAPI 3.1 API contracts, TypeScript request parsers, and automated migration/tenant-isolation tests.
- CI for the final Phase 2 branch commit `56aace1c38a9da17c03ed12a0cca7c159dd17050` passed: TypeScript, Vitest, SQLite execution of migration 0029, Worker syntax, production Worker preparation/syntax, and Worker runtime tests. PR-only Staging/Production smoke jobs were skipped by workflow conditions.
- **Staging D1 migration 0029 applied successfully** to `oq-varento-staging` (`18e957dd-af51-4500-a2e0-e7c6571abc7b`) using the Cloudflare D1 query API. Read-back confirms schema version 29 / `unified_platform_domain_schema`, 91 tables, 104 triggers, and 46 provider catalog entries with sort order 1–46. All 46 start `unverified`, pricing `unknown`, and globally disabled.
- Updated `schema/current-d1-schema.sql` with the migration 0029 DDL for the verified Staging schema snapshot.
- The OpenAPI document specifies versioned REST/SSE/realtime contracts; only shared TypeScript request parsers are implemented so far. The new endpoints themselves are not all live handlers.
- No Worker code deployment occurred as part of migration 0029. Production D1 and Production Worker remain unchanged. No provider credentials, accounts, payments, paid services, R2, or Stream billing were activated.
- Next: build the shared conversation/runtime and actual endpoint handlers on top of the accepted schema; continue to keep safe public link reader PR #128 separate until DNS-rebinding/network-egress hardening is resolved.


## 2026-12-26 — Phase 3 user workspace shell deployed to Staging

- PR #130 merged as `428c142b957bc2012f1d630c68b1d972f3b12867`. It adds the Personal Director's command palette (Ctrl/Command+K), navigation shortcuts, a safe text-only split preview, accessible state announcements, responsive layout, and a voice-orb presentation for existing browser dictation. It does not claim live voice, code execution, or a live app preview.
- CI run #538 (`51970439330`) passed TypeScript, Vitest, migration/tenant-isolation validation, Staging/Production Worker syntax, and all Worker runtime tests. PR-only live smoke jobs were skipped.
- Staging Worker `oq-varento-staging` version 164 (`5cccc3ad-c924-4f37-a12b-371cf6484cea`) was uploaded from the merged source and deployed at 100% traffic in deployment `3204d2e2-0a47-499a-b380-792206a6e901`. Read-back confirms the AI and Staging D1 bindings, the `SOURCE_COMMIT` pin to the merged commit, and the existing 5-minute Cron schedule.
- The version upload and deployment changed Staging only. Production Worker and Production D1 remain unchanged. No paid services, provider credentials, billing, R2, Stream, or external publishing were activated.
- Main push CI run #539 (`51970538134`) passed syntax/runtime tests and the existing Staging and read-only Production smoke suite before version 164 was deployed. A post-deployment smoke run is required and will be triggered by this status/config update.
- The browser-based live URL check was unavailable through the current inspection channel; do not treat automated pre-deployment smoke as post-deployment verification.


## 2026-12-26 — Phase 4 tool catalog and Staging release

- PR #132 merged as 90af121a632a1ca456bcffda4cd9345698f4e7ae. It adds the ordered catalog API and separate owner/personal tool pages and connection-list APIs. Provider connections are read-only metadata; no OAuth, API-key, credential, or provider action is started.
- CI run #543 (51971269766) passed TypeScript, Vitest, migration/tenant-isolation validation, Staging/Production syntax, and all Worker runtime tests. PR-only live smoke jobs were skipped.
- Staging D1 read-only query confirms exactly 46 catalog rows, sort orders 1–46, and all 46 remain unverified, unknown pricing, and globally disabled. No database rows were written during this verification.
- Staging Worker oq-varento-staging version 165 (6aacd266-d677-4ab2-b085-8dd5974592f5) was deployed at 100% traffic in deployment 001861a8-8f57-41be-8094-8ad33a675e34. Read-back confirms AI, D1, and SOURCE_COMMIT bindings for the merged commit.
- No Production code/data changed. No provider account, OAuth, secret, billing, paid integration, R2, Stream, or publishing connection was activated.
- The next main push smoke suite adds live checks for the 46 catalog entries, both catalog pages, and unauthenticated denial on both connection APIs.


## 2026-12-26 — Phase 4 smoke-test correction

- Main push CI run #546 (51971557676) passed code syntax and Worker runtime tests; its Staging smoke suite verified health, registration gating, and all 46 ordered catalog rows, then failed at the page check.
- Root cause: the owner tools page is correctly protected by the existing owner-session redirect (HTTP 302). The initial smoke test incorrectly expected the private owner page's HTML without authenticating.
- Corrected the smoke test to verify the personal page renders and the owner page redirects unauthenticated visitors (302), while both connection APIs continue to deny unauthenticated requests (401). No application code or production data changed for this correction.


## 2026-12-26 — Owner tool catalog navigation polish

- PR #135 merged as a7ebd03b1cc9fc9debaa4ea13105b1e667b1b421 after CI run #550 (51972157172) passed. The protected owner tools catalog is now reachable from the global owner navigation.
- Staging Worker version 166 (ad991700-ad02-4ff3-9ba6-5bcc9d19a098) is deployed at 100% traffic in deployment 10e37758-8a71-4bf6-9444-90aec9fab576. AI, Staging D1, and SOURCE_COMMIT bindings were preserved. Production remains unchanged.
- A follow-up main push smoke run will revalidate health, the 46 catalog entries, personal page rendering, owner-page redirect, and both connection API access boundaries.


## 2026-12-26 — Phase 5 security and financial controls schema

- PR #138 opened as a draft on branch feat/phase-5-security-financial-approval-controls.
- CI run #51989053886 passed TypeScript, Vitest, migration 0029 and migration 0030 SQLite tests, Staging/Production Worker syntax checks, production preparation, and Worker runtime tests. Staging/Production smoke jobs were skipped because this was a pull-request run.
- D1 Staging database oq-varento-staging accepted migration 0030 after the CI pass. Read-back confirms schema version 30, billing kill-lock enabled for every existing tenant, EMP-023 security role seeded, and trust-policy/signed-approval tables plus key triggers/index present.
- Production D1 and Worker were not changed. Billing remains locked; no provider credentials, payment provider, or paid service was enabled.
- Important: this is the schema/security-contract slice. Runtime JWT issuer/audience validation, billing unlock/lock route handlers, HMAC signing and one-time approval consumption, and the WebSocket ticket transport still require their own implementation and Staging E2E acceptance before these controls are considered fully enforced.
