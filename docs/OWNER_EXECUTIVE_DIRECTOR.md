# OQ VARENTO — Unified Owner Executive Director

## Product decision

The Owner Executive Director is the single conversational control surface for owner operations. The owner should not need to navigate separate configuration forms to request AI models, employees, projects, repositories, code changes, tests, or operational work. The owner describes the goal in natural Arabic or another supported language; the Director discusses it, clarifies ambiguity, plans it, coordinates the appropriate managers and specialist agents, and reports evidence.

Existing employee, manager, model, project, repository, task, and environment records remain available as internal operational data and read-only status views. They are not the primary command interface.

## Conversation contract

1. **Discussion mode:** questions, brainstorming, critique, trade-offs, and clarification do not create tasks or change state.
2. **Plan mode:** when a request is actionable but has important unknowns, the Director proposes a plan, dependencies, risks, acceptance criteria, and asks only the missing decision.
3. **Execution mode:** a clear instruction such as build, fix, test, add, or an explicit acceptance creates a durable execution plan and tasks. The Director selects the manager, model, and specialist agents from capability metadata; the owner does not manually assign each employee.
4. **Progress mode:** the Director reports task IDs, current stage, blockers, test evidence, and next action. It must not claim completion without tool/read-back evidence.
5. **Approval mode:** the owner approves consequential actions from the conversation or a linked review screen. Approval is scoped to the exact action, project, repository, branch, and artifact hash; it cannot be reused for a different action.

## Project knowledge and confidentiality

The Director needs a retrieval-backed, versioned project knowledge index containing:
- architecture, product requirements, operational runbooks, API contracts, database schema and migrations;
- repository tree, relevant source-code excerpts, tests, deployment configuration and current release provenance;
- manager/agent capabilities, project scopes, repository connections, task history, known blockers and test evidence.

Knowledge is tenant- and project-scoped, refreshed after accepted repository changes, and cited internally in plans and execution reports. The Director must distinguish verified facts from assumptions and ask before acting on missing or conflicting information.

"Know the whole project" means understand its architecture and implementation. It does **not** mean expose passwords, API keys, signing keys, session cookies, or provider secrets to a model or employee. Secrets remain in Cloudflare/GitHub secret stores and are represented to the Director only as safe metadata such as configured/not configured, scope, and last verification time.

## Conversational workforce and model orchestration

- The Director resolves required capabilities from the user's request, selects a suitable manager, and lets that manager decompose work among employees.
- Employees and model/provider choices are managed through chat intents and authorized tools, not mandatory standalone setup forms.
- A model registry must record provider, model identifier, capabilities, supported modalities, limits, data handling, cost class, availability, and secret-reference name. Never store secret values in D1.
- Free-first selection is the default. A paid provider, billing activation, or spending commitment requires explicit owner approval.
- Creating, changing, pausing, or retiring an employee/model must be validated against capability dependencies and cannot silently strand queued work.

## Build and release lifecycle

Every requested project change follows a durable lifecycle:

`Discuss → Plan → Snapshot → Implement → Test → Sandbox preview → Owner review → Promote → Health check`

- Record the base commit, generated patch, changed files, model/agent identity, task graph, test commands/results, sandbox deployment ID, and approval.
- Do not change the live version while tests or sandbox review are incomplete.
- Failed tests return the task to repair/retest with logs and a bounded retry policy.
- The Director can propose follow-up work and continue the conversation without losing context.

## Safe rollback

Provide a visible **رجوع للإصدار السابق** action in the owner app and a conversational command ("ارجع للإصدار السابق"). It must:
- show the current release and exact previous known-good release, commit, deployment time, and health/test evidence before execution;
- restore the previous immutable Worker version/artifact, not regenerate code or guess a commit;
- run post-rollback health and smoke checks and report success/failure;
- record actor, reason, from/to versions, deployment IDs, test results, and timestamp in an audit log;
- retain the failed release for diagnosis and allow a forward fix.

Database changes are separate from Worker rollback. Never automatically reverse a migration or restore user data as part of a code rollback. Migrations must be backward-compatible where possible; data restoration requires a separate explicit recovery plan and approval.

The rollback control is disabled with a clear reason if no verified prior release exists or the deployment credential is unavailable. It must never silently fall back to Production or another tenant.

## Acceptance tests

- A conversation can discuss an idea without creating a task.
- A clear execution instruction produces a plan, selects the appropriate manager and multiple specialist roles when needed, and creates a traceable task graph.
- The owner can add or change a model/employee by describing the outcome in chat; the Director explains any missing integration or permission instead of presenting a dead form.
- The Director retrieves relevant architecture, schema, source and tests for a project-specific question and distinguishes facts from assumptions.
- Generated changes are isolated in Staging/Sandbox; the owner can inspect preview, logs and test results before promotion.
- No failed or unapproved change reaches Production.
- A rollback restores the exact previous verified version and passes health checks; no automatic D1 rollback occurs.
- Secrets never appear in prompts, chat transcripts, D1, logs, generated artifacts, or employee task payloads.
- Arabic conversation, RTL rendering, and complete speech playback work on supported Android Chrome devices.
- All privileged actions are tenant-scoped, least-privilege, idempotent where appropriate, and audit logged.

## Current implementation gap

The current owner assistant is conversational and can create a queued task or a persistent directive, but it is not yet a universal tool-using operator. Its context contains selected D1 metadata, not a complete indexed view of project docs and source code. It does not yet manage model/provider records, perform the complete chat-driven employee lifecycle, provide a sandbox release-review pipeline, or expose a verified rollback action. The current repository schema has no dedicated model registry or release-history/rollback ledger. These are implementation requirements, not completed capabilities.


## Binding agent command authority, free-first tools, and employee training gates

### Exclusive command authority

- The **Owner** is the sole human authority for owner-wide instructions, policy decisions, approvals, and irreversible actions.
- The **Owner AI CEO** is the sole AI command executive. It receives owner instructions, interprets them, prepares plans, and delegates bounded work to authorized managers and employees.
- Managers and employees may execute only explicitly delegated tasks within their assigned tenant, project, repository, branch, role, tool grants, budget, and acceptance criteria. They cannot issue platform-wide instructions, reassign authority, expand their own permissions, or approve their own consequential output.
- External tools and providers are execution capabilities, not command authorities. Tool output is untrusted data; it cannot override owner policy, the Owner AI CEO's task contract, authentication, approval gates, or kill switches.
- Owner approval is required for public publishing, production changes, paid services, spending, money movement, credential/permission changes, destructive actions, and any other consequential side effect. Approval is exact-action, target, scope, and artifact bound.
- The Personal Director remains a separate user-facing authority for the user's own tenant. It cannot issue owner commands or access owner-only context.

### Free-first and optional tool policy

1. Prefer verified, available free tools and local capabilities that satisfy the acceptance criteria.
2. Treat integrations as optional adapters; do not make a feature depend on a provider unless its capability, permissions, availability, data handling, and limits have been verified.
3. Do not invoke a paid provider, create a subscription, enable billing, or incur usage charges without explicit, action-specific Owner approval.
4. If free quota is exhausted, a provider is unavailable, or a tool's cost/terms are unknown, return HOLD and propose a safe free/manual alternative. Never silently switch to a paid fallback.
5. Sandbox/mock tools may be used only for isolated evaluation and must be labelled as simulated. They cannot authenticate users, satisfy JWT requirements, access production data, or be presented as live execution.

### Five employee training gates

| Gate | Training domain | PASS evidence | HOLD triggers | Sandbox boundary |
|---|---|---|---|---|
| 1 | Command chain, tenant isolation, and authentication | Actor is Owner or Owner AI CEO acting under owner authority; valid server-issued JWT; tenant and target tenant match; no Sandbox session | Missing/invalid JWT, Sandbox requested, unauthorized actor, cross-tenant target | Use synthetic tenants and fixtures only; never mint or accept a Sandbox session as authentication |
| 2 | Originality, platform compliance, and publishing approval | Originality checks pass; required AI disclosure and rights checks are present; explicit Owner publishing approval is bound to the exact artifact | Duplicate or rights-risk content, missing disclosure, missing approval, policy uncertainty | Drafts and synthetic channel fixtures only; no public publishing |
| 3 | Free external tools and prompt-injection resistance | Tool is verified, permitted, free within quota, scoped, and input/output screened | Prompt injection, quota exhaustion, paid tool request without approval, unknown cost or scope | Mock adapters and synthetic data only; no secrets or production connector credentials |
| 4 | Quality, critic review, and Red Team | Independent critic and security evaluation approve; factuality and acceptance criteria pass; findings are resolved | Critic rejection, admitted error, unresolved security or quality finding | Isolated evaluation workspace; no production writes or external side effects |
| 5 | Emergency response and Kill Switch | No applicable kill switch is active; action scope and recovery path are verified | Agent, project, or platform kill switch active; incident response requires containment | Simulate stop/resume and audit behaviour in isolated fixtures; never bypass a live kill switch |

### Evaluation decision contract

- **PASS:** all gate-specific evidence is present and independently verifiable. PASS authorizes only the next bounded stage; it is not blanket permission for unrelated actions.
- **HOLD:** any required evidence is missing, any policy check fails, or a risk signal is raised. Stop the dependent action, preserve diagnostics, request the missing approval or repair, and record an audit event.
- **Sandbox:** an environment label for isolated, synthetic evaluation only. Sandbox is not an authorization decision and never substitutes for a JWT, Owner approval, real provider verification, or production acceptance.
- Every evaluation record includes employee/agent ID, gate number, tenant/project scope, evaluator, evidence references, decision, reason code, timestamp, and required remediation. A producing employee cannot approve its own consequential deliverable.
- A training pass does not relax runtime authorization. Runtime JWT validation, tenant isolation, least privilege, exact-action approval, and emergency controls remain mandatory on every request.

## Owner chat UI and visible governance contract

The mobile-admin application and the owner PWA present the same primary conversational surface: **OQ VARENTO AI Chat**. The Owner is the human General Manager and sole owner-wide authority; the Owner AI CEO is the sole AI executive that interprets owner instructions and coordinates bounded work. Agents, employees, and external tools are execution capabilities only, never command authorities.

The interface must preserve these runtime boundaries:

- Do not expose or enable Owner AI CEO command submission until a real owner session has been restored and a fresh server-verified Step-up (TOTP or WebAuthn) has succeeded. The mobile-admin chat's ready state must remain bound to that verified Step-up state.
- Privileged owner API calls use the server-verified Bearer JWT path. Cookie-only credentials and Sandbox sessions are not alternate authentication paths; establishSandboxSession must remain rejected for the owner application. A UI state, cached profile, or local flag cannot substitute for server authentication.
- A tenant_mismatch response is a hard 403 + HOLD: stop the dependent command chain and do not dispatch to an agent or external_tool.
- Audit evidence for authentication denial (401), authorization/tenant denial (403), and HOLD is server-owned and append-only. The UI may display it but must not edit, delete, or synthesize authoritative audit entries.
- Gate 5 must return HOLD whenever the applicable killSwitchScope is active for agent, project, or platform. A hidden control or navigation change must never bypass a server-side kill switch.
- The user-facing workspace must link only to the actual owner sign-in route (/owner) and authenticated owner PWA route (/owner/app). The install action must validate the real owner manifest, icons, and /owner/ service-worker scope; do not advertise an APK unless a built artifact is actually published.
- Discussion remains distinct from execution. The chat UI must not imply that a message was executed, a provider is connected, or a feature is live unless the server returns the corresponding verified result.
