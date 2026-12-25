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

The Staging Worker contains a guarded GitHub executor that can create a bounded branch, commit, and Pull Request for an explicitly connected project. It supports exact-context edits in large source files, rejects unsafe paths and production artifacts, treats repository content as untrusted data, and does not merge or deploy. Repository writes require a one-time owner approval bound to the exact task, project, repository, branch, manager, and employee; approval is consumed only after PR creation.

**Current state: blocked pending owner configuration.** The Staging Worker currently has no `GITHUB_TOKEN` secret and no project repository connection, so no real repository-write E2E has been claimed. Before testing, create a GitHub fine-grained token scoped only to the intended repository with Metadata read, Contents read/write, and Pull requests read/write; add it as the Staging Worker secret `GITHUB_TOKEN` in Cloudflare, then connect the repository from Owner → Managers. Never paste the token into ChatGPT, D1, source files, or browser code. The current implementation uses a single Worker secret; migration to a GitHub App installation-token flow and fine-grained per-agent grants remains future work.

Production Worker and D1 remain unchanged. Do not enable `ai_agents`, `agent_orchestration`, or external actions until credentials, explicit repository grants, tool allowlists, owner approval, audit records, and staging-only E2E tests are verified.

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
