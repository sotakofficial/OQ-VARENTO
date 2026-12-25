# OQ VARENTO

OQ VARENTO is a free-first Universal AI workspace for coordinating specialist AI agents, projects, tools, and workflows across web and installable PWA experiences.

This repository is independent of Sotak. Do not import, modify, or deploy Sotak code from this repository.

## Live infrastructure

- Production: https://oq-varento-core.sotakofficial1.workers.dev
- Staging: https://oq-varento-staging.sotakofficial1.workers.dev
- Production D1: `oq-varento-core` (`909286da-a8ee-4883-bd5f-8e6db2e02839`)
- Staging D1: `oq-varento-staging` (`18e957dd-af51-4500-a2e0-e7c6571abc7b`)
- Both Workers have Cloudflare AI and D1 bindings. Their databases are isolated.

## Platform modules

1. Identity, owner authentication, sessions, and recovery.
2. Personal AI manager and separate system AI manager.
3. Specialist agent registry, task delegation, execution history, and audit events.
4. Projects, private manager workspaces, and explicit project access.
5. Owner dashboard, agent/task/approval views, treasury, and system controls.
6. Isolated staging and production environments.
7. Usage metering, subscription plans, entitlements, and branding rules.
8. Wallet ledger and double-entry treasury foundation.
9. Trend intelligence and creator workflow foundations.
10. Security, tenant isolation, privacy, retention, and release controls.

## Repository layout

- `cloudflare/worker-staging.js` — complete Worker source synced from the deployed staging environment.
- `scripts/prepare-production.mjs` — deterministic staging-to-production configuration transform.
- `cloudflare/worker-production.js` — generated production Worker (created by the preparation script).
- `migrations/` — versioned security and feature migrations; see `migrations/README.md` for historical reconciliation.
- `schema/current-d1-schema.sql` — verified D1 DDL snapshot for recovery/review, not a migration.
- `docs/` — architecture, requirements, deployment, and status.
- `tests/` — automated tests.
- `wrangler.staging.toml`, `wrangler.production.toml` — isolated deployment targets.

## Local commands

Requirements: Node.js 20+ and npm.

```sh
npm install
npm run check:worker
npm run typecheck
npm test
npm run dev:staging
```

Deploy staging with `npm run deploy:staging`. Production deployment runs syntax checks, type checks, and tests before invoking Wrangler: `npm run deploy:production`.

Never point a deployment at the wrong D1 database. Never commit secrets, bootstrap tokens, passwords, password hashes, API keys, or session tokens.

## Current status

The staging and production Workers use separate D1 databases. The latest staging release includes verified registration scaffolding, owner feature controls, manager/project/environment administration, and expanded tenant-scope guards. It must pass the live staging smoke gate before promotion to production. The latest staging release passed its live smoke gate, was promoted to production, and passed the post-deployment production smoke suite. See `docs/STATUS.md` for exact deployment IDs and remaining blockers. See `docs/STATUS.md` for exact deployment IDs and remaining blockers.

## Current implementation limits

The project is **not complete yet**. Public registration is closed until Brevo email delivery is configured; the production owner must complete one-time bootstrap; AI agents currently generate plans rather than execute external tools; and live payments, video generation, live media, moderation, and real sandbox runtimes are not connected. Feature flags keep those paths disabled. The evidence-based requirement matrix is in `docs/REQUIREMENTS.md`.

## Production owner setup

The owner setup helper is live at https://oq-varento-core.sotakofficial1.workers.dev/owner/bootstrap-helper. It generates the one-time token locally in the browser; follow `docs/OWNER_BOOTSTRAP.md` to store only the token hash in production D1 and create the owner account.
