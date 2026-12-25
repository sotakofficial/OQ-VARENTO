# Deployment and runtime

## Active Cloudflare resources

- Production Worker: `oq-varento-core`
- Production URL: https://oq-varento-core.sotakofficial1.workers.dev
- Production D1: `oq-varento-core` (`909286da-a8ee-4883-bd5f-8e6db2e02839`)
- Staging Worker: `oq-varento-staging`
- Staging URL: https://oq-varento-staging.sotakofficial1.workers.dev
- Staging D1: `oq-varento-staging` (`18e957dd-af51-4500-a2e0-e7c6571abc7b`)
- Both Workers have Cloudflare AI and separate D1 bindings.

## Source of truth

`cloudflare/worker-staging.js` is the full staging Worker source. Run `npm run prepare:production` to generate `cloudflare/worker-production.js`. The transform maps the platform tenant, cookie namespace, and runtime environment labels to production while preserving the user-selectable Development, Staging, and Production project environments. It fails if staging-only identifiers or labels remain.

The D1 schema snapshot is `schema/current-d1-schema.sql`; it is for review/recovery only. Apply numbered migrations in `migrations/` in order. Historical versions 1–15 predate the checked-in migration files; see `migrations/README.md`. Migrations 16–19 are versioned and applied to both live databases.

## Release gate

GitHub Actions runs:
1. Node dependency install, TypeScript typecheck, and Vitest.
2. Staging Worker syntax check and production Worker generation/syntax check.
3. Worker runtime tests.
4. Live staging smoke tests for health/D1, homepage/PWA, registration gating, and owner-route authorization.
5. Live production smoke tests after the staging gate succeeds.

Production release procedure:
1. Deploy the exact staging source to the staging Worker.
2. Require the latest CI staging smoke job to pass against that deployment.
3. Generate the production Worker with `scripts/prepare-production.mjs`.
4. Confirm production D1 compatibility and the production D1 binding.
5. Deploy the exact tested source to `oq-varento-core`.
6. Require live production health, homepage/PWA, registration-gate, and owner-route checks to pass.
7. Record deployment/version IDs and evidence in `docs/STATUS.md`.

Never point production at the staging D1 database. Never copy staging sessions, bootstrap tokens, password hashes, or user data into production.

## Current safety posture

- Owner API and owner pages require a verified owner session.
- Public registration requires the `public_registration` feature flag plus `BREVO_API_KEY` and `BREVO_SENDER_EMAIL`; those email settings are not currently configured.
- Wallet and treasury remain simulation/accounting-only. Payout creation and approval are feature-gated.
- AI task runs currently produce plans, not external repository edits or live deployments.
- Project environments are metadata records and remain `provisioning` until a real isolated runtime is connected and verified.
- Payment, subscription, payout, video, live-media, and autonomous external-tool features remain disabled until providers, secrets, approvals, and end-to-end tests are complete.
- Production owner bootstrap is not complete; the owner must initialize the account through the one-time browser helper.
