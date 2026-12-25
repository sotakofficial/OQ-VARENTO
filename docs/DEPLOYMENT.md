# Deployment and runtime

## Active Cloudflare resources

- Production Worker: `oq-varento-core`
- Production URL: https://oq-varento-core.sotakofficial1.workers.dev
- Production D1: `oq-varento-core` (`909286da-a8ee-4883-bd5f-8e6db2e02839`)
- Staging Worker: `oq-varento-staging`
- Staging URL: https://oq-varento-staging.sotakofficial1.workers.dev
- Staging D1: `oq-varento-staging` (`18e957dd-af51-4500-a2e0-e7c6571abc7b`)
- Both Workers have Cloudflare AI and D1 bindings. The two D1 databases are separate.

## Source of truth

`cloudflare/worker-staging.js` is the full staging Worker source retrieved from the deployed staging script.

Run `npm run prepare:production` to generate `cloudflare/worker-production.js`. The preparation step maps the staging tenant, project, cookie namespace, and environment labels to their production counterparts and validates that no staging tenant identifiers remain.

Never point production at the staging D1 database. Never copy staging sessions or raw credentials into production.

## Production release

1. Run syntax and acceptance checks.
2. Review the generated production source.
3. Confirm the production D1 schema is compatible.
4. Deploy the generated Worker with the production D1 and AI bindings.
5. Verify `/api/health`, the public homepage, and unauthenticated owner API rejection.
6. Keep registration, payment collection, payouts, and autonomous external tool execution disabled until their integrations and controls are verified.

## Current security posture

- Owner API requires an authenticated owner session.
- Public registration is closed.
- Wallet and treasury are ledger/simulation only; no real deposits, withdrawals, or payouts are enabled.
- Production owner account bootstrap is not complete. The owner must initialize their password through a one-time bootstrap flow before the private owner console can be used.
- Do not commit bootstrap tokens, passwords, password hashes, API keys, or session tokens.
