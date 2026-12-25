# External integration prerequisites

The application intentionally does not enable provider-dependent features until credentials and end-to-end verification exist.

## Email delivery

Used for public account verification and owner password recovery.

- Worker secrets/vars: `BREVO_API_KEY` (secret) and `BREVO_SENDER_EMAIL` (verified sender address).
- Configure the values separately on both `oq-varento-staging` and `oq-varento-core`.
- Verify sender/domain ownership with Brevo and test delivery in staging.
- Only then set `public_registration` to `enabled=1, mode='active'` through the owner feature controls.
- Never put the API key in Git, D1, a browser bundle, or ChatGPT messages.

## GitHub and external agent execution

No GitHub OAuth/App credentials or per-user installation grants are currently bound to either Worker. The current AI task runner generates and records plans; it does not edit repositories, deploy code, or call external services. Do not enable `ai_agents` or `agent_orchestration` until a scoped OAuth/App integration, tool allowlist, approval checks, audit records, and staging-only execution tests exist.

## Payments and withdrawals

The ledger and treasury are internal accounting foundations only. There is no verified live payment adapter or webhook signature-validation path configured. Provider onboarding, API credentials, webhook secrets, idempotency tests, refund handling, reconciliation, and legal/business verification are prerequisites. Keep `payment_collection`, `subscriptions`, `verified_billing`, and `treasury_payouts` disabled.

## Video, audio, and live media

No end-to-end media storage, transcoding, live transport, or provider-backed moderation integration is configured. Keep `creator_studio`, `live_media`, and `live_streaming` disabled until a provider and storage lifecycle are implemented and tested.

## Owner bootstrap

Production currently has no owner account. Use the browser-only helper at:

https://oq-varento-core.sotakofficial1.workers.dev/owner/bootstrap-helper

Run the generated SQL in the production D1 console, then create the owner password at:

https://oq-varento-core.sotakofficial1.workers.dev/owner/setup

The bootstrap token and password must remain in the owner's browser/password manager; do not send them through ChatGPT or GitHub.
