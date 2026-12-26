# OQ VARENTO — requirements traceability

Status labels are evidence-based: **partial** means some behavior exists but acceptance is incomplete; **blocked** means a required provider/credential is absent; **not implemented** means no end-to-end path exists.

| ID | Requirement | Current status | Evidence / remaining acceptance |
|---|---|---|---|
| ID-01 | Secure registration, login, logout, and session expiry | Partial / blocked | Tenant-bound sessions, separate owner/user login/logout endpoints and cookies, PBKDF2 password hashing, and email-verification registration flow exist. Password policy: 6–128 characters across owner bootstrap, registration, password change, and password reset; regression-tested in both Worker variants. PR #17 adds the same dedicated Arabic `/login` entry point to both Worker sources, preserves `/app` embedded login and separate `/owner` login, and adds mocked runtime tests for valid/invalid credentials, secure session cookie attributes, cross-origin rejection, and unauthenticated session checks on both Workers. PR #17 is merged and deployed to Staging (version `46742245-df16-41f9-a56a-5a94978ed38e`). Live authenticated browser acceptance is still pending before Production promotion. Registration and email recovery remain closed until Brevo is configured and delivery is tested. |
| AUTH-01 | Server-side role and permission enforcement | Partial | Owner-only routes, method allowlist, origin checks, and protected APIs exist. Complete role matrix and IDOR test coverage remain. |
| TEN-01 | Strict tenant/user/project isolation | Partial | PR #19 makes owner session validation follow the session tenant and binds owner dashboard/task/job/agent/approval/wallet/audit/manager/project/environment/access/workspace APIs and writes to that tenant. CI regression tests cover both Worker variants and SQL binding counts; Staging deployment and smoke pass. Database scope triggers remain. Real multi-owner tenant login/selection, authenticated browser IDOR tests, and full user-side cross-tenant API coverage remain. |
| PM-01 | Personal AI manager is the primary user interface | Partial | Verified-user text chat, conversation history, private task context, explicit personal-task creation/status, tenant/user-scoped task list, browser-native Arabic dictation and playback, safe rich Markdown replies, per-reply copy, and explicit opt-in memory CRUD/context are implemented on Staging (PRs #45, #47, #51, #53, #65, #112, #114; migrations 0024 and 0028). PR #114 adds up to 50 user-entered memories with tenant/user isolation; no automatic saving. PR #115 adds tasks, task events, memories, and memory-event metadata to user data export. PR #116 adds schema-availability fallback, a 4 KiB Arabic input request limit, and explicit AI-context disclosure. This director cannot access owner workforce controls. Full account deletion, project integrations, file/image upload, live audio streaming, server-side speech processing, and broader personal workflow actions remain. |
| SM-01 | System AI manager is distinct from personal manager | Partial | Separate manager records and owner-side manager administration exist. Independent system-manager runtime/policy orchestration remains. |
| AG-01 | Specialized agents have explicit capabilities and tool grants | Blocked | Agent registry and role records exist; the manager now produces explicit delegation instructions and acceptance criteria before the employee plans. The GitHub adapter is implemented but gated by a missing Staging Worker secret and project connection; Staging Worker v131 shows the missing-secret setup guidance in the owner console. Fine-grained per-agent capability grants and other OAuth/tool adapters are not configured; agents must not be described as fully autonomous executors. |
| TASK-01 | Tasks support assignment, status, retry, and execution history | Partial / blocked | Durable queue, manager preflight/delegation, employee planning, event history, specialist-role dispatch isolation, and a GitHub branch/commit/PR executor gated by one-time owner approval are implemented on Staging. A real scheduled manager→employee→approval E2E passed on a disposable Staging task. Actual repository edits remain blocked until the Staging Worker `GITHUB_TOKEN` secret and a project repository connection are configured; Automatic repair/retry, sandbox execution, and live CI-monitor acceptance remain. The monitor is deployed but cannot poll a real PR until the Staging GitHub secret and project repository connection are configured. |
| OWNER-01 | Owner console exposes platform operations securely | Partial / blocked | Protected owner console, feature controls, manager/project/environment screens, wallet/treasury views, and audit records exist. Production owner bootstrap is incomplete. |\n| OWN-02 | Owner directives bind all managers and employees | Partial — Staging deployed | Tenant-scoped directives, owner-only create/list/revoke APIs, audit events, and manager/agent planning-context injection are deployed on Staging (migration 0022, Worker v117). CI and unauthenticated route smoke checks pass. Deterministic action-policy enforcement, authenticated owner acceptance, and actual task execution remain pending. Production is unchanged. |
| SAN-01 | Staging is isolated from production | Partial | Separate Workers and D1 databases are verified. Project environment rows are metadata only; per-project isolated runtime provisioning remains. |
| APP-01 | User can review proposed changes before promotion | Partial | Owner approval request/list/decision APIs now support tenant-scoped pending requests, conditional approve/reject, and audit events. Decisions do not execute actions. Preview artifacts, CI-gated promotion, exact-payload binding, and rollback pipeline remain unimplemented; PR validation and Staging acceptance are pending. |
| AUD-01 | Privileged actions are auditable | Partial | Manager/project/environment/feature/payout/task actions write audit records. Full coverage, immutable retention, and audit review/export tests remain. |
| WAL-01 | Wallet uses a ledger rather than mutable balance-only records | Partial | Ledger and treasury foundations exist; balances are derived. Real provider settlement, reconciliation, and idempotent event tests are absent. |
| PAY-01 | Payment events are verified and idempotent | Blocked | No verified payment provider/webhook integration. Real collection, subscriptions, deposits, refunds, and withdrawals remain disabled. |
| PRIV-01 | Retention, export, and deletion policies are explicit | Partial | PR #24 adds authenticated user export of profile, memberships, conversations, and messages, scoped to the authenticated user and excluding credentials/tokens. Automated retention, account deletion, deletion request/approval lifecycle, and export audit records remain unimplemented. |
| SAFE-01 | Reports and moderation actions are tracked | Not implemented | Provider-backed video/live moderation, report lifecycle, and escalation are not complete. |
| MEDIA-01 | Private, tenant-isolated file/media uploads and retrieval | Blocked | R2 is not enabled on the Cloudflare account (API error 10042). No bucket/binding exists; the current owner file picker is preview-only and chat sends text only. Enable R2, provision a private Staging bucket, then implement scoped upload/download/delete and acceptance tests before Production. |
| OPS-01 | Deployments are tested and observable | Partial | CI runs typecheck, Vitest, staging/production syntax, runtime tests, and live smoke gates. Rollback drills, SLOs, incident response, and recovery tests remain. |

## Product experience

- Responsive Arabic RTL web/PWA experience: foundation deployed.
- PWA install manifest and service-worker assets: present; owner PWA now launches `/owner/app`; install behavior still requires device-level acceptance.
- Dark visual system: background `#0B1220`, gold `#D4AF37`, cyan `#38BDF8`.
- Free tier branding and paid entitlements: policy defined; billing and entitlement activation are not live.
- AI video creation, original character animation, and live audio/video: planned differentiators, not implemented end-to-end.

## Release constraints

- Free-first infrastructure and dependencies.
- No paid API or subscription commitment without explicit approval.
- No production promotion before latest staging smoke passes.
- No enabling provider-dependent feature flags without credentials, security checks, and end-to-end tests.
- No claim of Google indexing until verified with public URLs and Search Console or equivalent evidence.


## 2026-12-26 — Staging repository executor state

- Migration 0023 is applied to Staging D1; the GitHub connection API and owner UI are deployed in Worker v127.
- The owner-only repository API returns only `github_token_configured: true|false`, never the token.
- The executor supports context-checked edits in large source files, creates a dedicated branch and Pull Request, and excludes Production files/configuration, GitHub workflows, secrets, and lockfiles.
- Staging Worker secrets read-back currently returns an empty list. Repository write execution is therefore **blocked**, not live, until `GITHUB_TOKEN` is added as a Worker secret and a project is connected.


## 2026-12-26 — Personal Director acceptance update

- User personal tasks are stored in `user_personal_tasks` and `user_personal_task_events`, isolated by authenticated `tenant_id` and `user_id`; owner workforce tables are not reused.
- The Personal Director may create a personal task only when the model returns an explicit `create_task` action; the API returns `task_created` and the PWA displays a private task list with completion controls.
- Browser voice dictation uses SpeechRecognition with `ar-EG`; only the transcript is sent to the chat API. This is speech-to-text, not audio upload or voice synthesis.
- Employee dispatch now filters for `status='active'`; currently only the software engineering agent is active. Other role records remain planned.


## 2026-12-26 — Owner approval and personal task updates

- Repository writes require `require_approval_for_external_actions=1` owner approval bound to the task and repository target; approved requests requeue the task and are consumed only after a PR is created. Production deployment and merge remain outside the worker's permissions.
- Personal Director can create and update personal task status only within the authenticated user's tenant and account; user task events are recorded separately from owner workforce task events.


2026-12-26: GitHub task Pull Request monitoring is hardened for fair scheduling, heartbeat refresh, successful-check evidence, and exact repository/base/commit recovery. PR #79 and main CI run `51866871401` passed; Staging Worker v137 is deployed. Live repository writes remain gated by the missing Staging GitHub secret and project repository connection.

## 2026-12-26 — conversational chat rendering and voice affordances

- **PM-01:** PR #112 is merged and deployed to Staging. Personal chat has safe structured response rendering, copy, browser-native Arabic dictation, and browser-native Arabic speech playback. Server chat remains text-only; dictation sends only a transcript.
- **Owner Executive Director:** PR #113 is merged and deployed to Staging. Owner assistant messages now render safe structured responses and expose copy and speech playback. Existing browser-native dictation remains.
- These UX additions do not make the chat a multimodal or real-time voice assistant. File attachments, image/audio upload, live streaming speech, and generated audio remain incomplete or provider-blocked. Real authenticated device/browser acceptance is still required.


## 2026-12-26 — Personal Director memory and data export traceability

- **PM-01 memory:** PR #114 and migration 0028 add explicit user-controlled memory list/create/delete, with tenant membership enforcement, viewer write restrictions, origin checks, duplicate detection, bounded size/count, and chat-context injection scoped to the authenticated user. No automatic memory extraction is enabled.
- **Privacy/export:** PR #115 includes personal tasks, task events, memories, and metadata-only memory events in user data export. Optional table detection preserves compatibility with Production's older schema.
- **Still partial:** user-facing account deletion and retention workflows, authenticated end-to-end browser acceptance, and a Production migration/deployment plan remain outstanding. Production has not received migration 0028.


- **Memory schema compatibility:** PR #116 ensures chat remains functional before migration 0028 is installed, while memory CRUD reports a clear unavailable state instead of failing the chat. The 1,000-character UI limit is backed by a 4 KiB request-body limit.


## OWNER-PWA-01 — Installable owner control-panel application

- The owner control panel is a separate installable PWA from the end-user application.
- Its authenticated manifest must use the stable app ID and launch route `/owner/app`, with scope `/owner/`, Arabic RTL metadata, standalone display, and the project square icon.
- The owner app must register its service worker only for the `/owner/` scope. Owner pages and authenticated API responses must remain network-only; do not cache private owner data for offline use.
- The owner app screen must expose an install action when the browser provides `beforeinstallprompt`, and a clear browser-menu fallback when it does not.
- Automated acceptance must cover both Staging and generated Production Worker sources: authenticated manifest success, anonymous manifest denial, app-to-manifest association, install control, service-worker registration and script response, and scope isolation.
- Device acceptance remains required on Android Chrome: sign in, open `/owner/app`, install from the in-app prompt or browser menu, launch from the home screen, verify the owner session, and confirm logout/re-authentication still works.


## LIVE-AI-01 — AI Live Studio (approved project scope)

- Incorporate the user's AI livestream project as a first-class OQ VARENTO module, separate from Sotak.
- Scope includes real-time creator sessions, AI presenter/co-host or digital character, live audience interaction, moderation/reporting, creator controls, and owner administration.
- The module is **not implemented end-to-end** and must remain disabled until a genuine real-time media path passes device, reconnect, access-control, and multi-viewer acceptance.
- Free-first is mandatory: do not enable Cloudflare Stream or any paid media/API provider without explicit approval. Document the limits of any peer-to-peer prototype; signaling alone is not media delivery.
- Recordings/replays remain disabled until R2 or another approved storage path, retention, deletion, and access controls are operational.
- Detailed scope and acceptance criteria: `docs/AI_LIVE_STUDIO.md`.
