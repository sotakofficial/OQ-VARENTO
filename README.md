# OQ VARENTO

OQ VARENTO is an independent, free-first Universal AI workspace for orchestrating specialized AI agents, projects, tools, and workflows across web and app experiences.

> This repository is independent of Sotak. Do not import, modify, or deploy Sotak code from this repository.

## Non-negotiable engineering principles

- Build a complete, secure, testable product; never label unfinished work production-ready.
- Prefer free/open-source infrastructure and free tiers. Any paid dependency requires explicit approval.
- Separate development, staging, and production. Test changes in staging before production deployment.
- Enforce tenant, user, project, and role isolation server-side.
- Never commit secrets, tokens, credentials, private user data, or production exports.
- Audit privileged actions, agent activity, approvals, and financial operations.
- Agents operate only within explicit permissions, budgets, and policy boundaries.
- Use original project assets and the approved OQ VARENTO visual direction.

## Existing infrastructure (inspect before modifying)

- Cloudflare Worker: `oq-varento-core`
- Worker URL: https://oq-varento-core.sotakofficial1.workers.dev
- Cloudflare D1 database: `oq-varento-core`
- Database ID: `909286da-a8ee-4883-bd5f-8e6db2e02839`
- Region: Europe

These resources were provisioned before repository initialization. Inspect deployed configuration and the live schema before changing code, bindings, or migrations.

## Product domains

1. Identity, authentication, sessions, and account recovery.
2. Personal AI manager: the user's primary conversational interface.
3. System AI manager: platform-wide operations, policy, and oversight, separate from the personal manager.
4. Specialized agent workforce, roles, permissions, assignments, and audit trails.
5. Projects, tasks, schedules, approvals, and execution history.
6. Owner console and mobile-friendly administration.
7. Isolated development/staging sandbox with preview and approval gates.
8. Knowledge, files, connectors, and tool permissions.
9. Usage metering, wallet ledger, deposits, withdrawals, and subscription entitlements.
10. Security, privacy, retention, export, deletion, incident response, and observability.

## Repository layout

- `src/` — Worker/API source.
- `migrations/` — reviewed, versioned D1 migrations.
- `docs/` — architecture, requirements, security, and operations.
- `tests/` — automated tests and acceptance checks.

## Local development

Requirements: Node.js 20+ and npm.

```sh
npm install
npm run typecheck
npm test
npm run dev
```

Never run migrations against production from a developer workstation. Use the documented migration and release procedure after schema review and staging verification.

## Current status

Repository baseline is being established. Authentication, agent execution, owner console, billing, and production readiness are not yet verified. See `docs/STATUS.md`.
