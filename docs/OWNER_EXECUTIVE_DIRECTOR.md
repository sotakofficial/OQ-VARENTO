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
