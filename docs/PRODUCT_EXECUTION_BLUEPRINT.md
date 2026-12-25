# OQ VARENTO — product and execution architecture

## Product boundaries

OQ VARENTO has two intentionally separate assistant products:

1. **Personal Director** — available only in the public website and user PWA. It helps an authenticated user understand and use the product, manage their own work, and access only that user's tenant data. It is not an owner console and cannot administer platform employees or projects.
2. **Owner Executive Director** — available only in the owner console and owner PWA. It is the owner's command interface for all explicitly connected owner projects, repositories, environments, and AI staff. It can plan and coordinate work, but cannot bypass platform safety controls, approvals, budgets, or the emergency stop.

The assistants may share visual language and model-routing infrastructure, but never share conversation scope, memory scope, authorization, tool grants, or data access.

## UI system

- Visual tokens: near-black `#0A0A0F`, premium gold `#D4AF37`, restrained violet/gold luminous orb, glass surfaces, subtle borders and focus rings.
- Typography: IBM Plex Sans Arabic, RTL-first, with correct LTR isolation for code, URLs, identifiers, and currency.
- Responsive public web/PWA and owner console/PWA. Desktop navigation uses a sidebar; mobile uses a compact drawer and bottom navigation where appropriate.
- Every screen must include loading, empty, error, offline, permission-denied, and retry states. Reduced-motion and keyboard/screen-reader support are required.
- Theme preference is user-controlled (dark/light/system) and persisted per account/device.

## Screens and navigation

### User product
- Home / new task: “ماذا تريد أن تنجز؟”, prompt composer, microphone, image/file attachments, quick actions, recent conversations and active background jobs.
- Conversation: streamed assistant response, safe citations, attachment previews, retry/edit, stop generation, copy, feedback, and explicit action confirmations.
- Navigation drawer: history, projects, employees (only where user entitlement permits), tasks, library, settings.
- Background tasks: durable status, progress events, pause/resume/cancel, retry and notification preferences.
- Settings: language, theme, memory controls, privacy/export/delete, usage and cost caps.

### Owner product
- Owner dashboard: executive director command bar, workforce, connected projects, task throughput, cost/budget, pending approvals, activity/audit trail and immutable emergency-stop control.
- Owner assistant: separate conversation history, voice/text composer, project/workspace context selector, proposed changes and approval cards.
- Workforce: manager/employee hierarchy, capabilities, model preferences, instructions, status, assigned projects and audit history.
- Project workspace: repository connection, branch/ref, development/staging/production environments, isolated preview, test evidence and release history.
- Approvals: exact action, target, diff/impact, estimated cost, expiry, approve/reject, and actor record.
- Mobile owner PWA mirrors the core controls and keeps emergency stop reachable.

## Agent hierarchy and execution

- Owner Executive Director -> domain managers -> specialist agents.
- Each agent has a tenant, role, explicit capability set, model policy, project grants, budget, concurrency limit and status.
- Delegation is represented as durable task/job records; every handoff records parent, assignee, inputs, outputs, timestamps and status.
- Model router chooses only among configured and authorized providers based on capability, latency, quality policy, and budget. Provider secrets remain server-side.
- Parallel execution is bounded by tenant and global concurrency policies. Retries are idempotent and bounded.
- Background execution uses durable jobs, leases, retry windows and event history. A browser session is never the worker process.

## Project change lifecycle

1. Parse the owner's request into a scoped change proposal.
2. Resolve the explicitly connected repository/workspace and target branch.
3. Create an isolated branch/worktree or provider sandbox; never edit production directly.
4. Delegate implementation, tests, security review and UX review.
5. Run automated tests and capture logs, diffs, artifacts and preview URL.
6. Produce a release candidate and request owner approval.
7. Promote only the exact approved commit/artifact to production.
8. Verify health and smoke tests; preserve rollback metadata.

A project environment row marked `provisioning` is metadata, not an executable sandbox. Never present it as a live preview.

## Approval and safety invariants

- External actions (publish/send/call/purchase/payment/delete/deploy/production write) require a scoped, unexpired approval bound to the exact payload/target.
- The owner cannot configure away the hard emergency stop, tenant isolation, authentication, immutable audit, or provider-side authorization.
- A kill switch prevents new work claims immediately. Existing executions receive a cancellation signal and must stop at safe checkpoints.
- Per-tenant daily cost ceiling, per-job estimate, model allowlist and max parallel agents are checked server-side before dispatch.
- No secret, password, verification code, session cookie, or provider key is placed in model context or logs.
- Audit events are append-only from application workflows; sensitive payloads are redacted.

## Data model additions

Migration 20 introduces:
- `agent_runtime_controls`: per-tenant kill switch, concurrency ceiling, daily cost ceiling/currency, mandatory external-action approval, and updater audit reference.
- `agent_jobs`: durable queued/scheduled/running/succeeded/failed/cancelled work with lease, retry, schedule and idempotency-by-task scope.
- `agent_job_events`: tenant-scoped append-only execution timeline with actor and structured payload.

These tables are a durable foundation only. They do not by themselves create a queue consumer, sandbox, model provider, repository grant, payment rail, or media pipeline.

## Delivery gates and acceptance

A capability is marked **live** only when its provider is configured, server authorization is enforced, a real end-to-end test passes, and operational monitoring exists. UI previews and plan generation are not execution.

Required acceptance suites:
- User/owner session and conversation isolation, including IDOR attempts.
- Tenant boundary tests for every job, agent, project, approval and audit write.
- Kill switch, pause/resume/cancel, lease expiry and retry/idempotency.
- Budget exhaustion, parallelism caps and model fallback.
- Approval payload tampering, expiry, replay and actor authorization.
- Sandbox branch isolation, artifact provenance, exact-commit promotion and rollback.
- PWA offline/loading/error/empty states and responsive RTL/LTR behavior.
- Data export, deletion, retention, incident response and recovery drills.
