# Project status

Last checked: 2026-12-25

## Deployed and verified

- GitHub repository: `sotakofficial/OQ-VARENTO` (currently public).
- Production Worker: `oq-varento-core`.
- Production URL: https://oq-varento-core.sotakofficial1.workers.dev
- Latest production deployment: `7fcbad6269b14d24af03d32e872be957`.
- Staging Worker: `oq-varento-staging`.
- Staging URL: https://oq-varento-staging.sotakofficial1.workers.dev
- Latest staging deployment: `51653b0085714c42bdeb531642861739`.
- Both Workers have Cloudflare AI and their own isolated D1 database bindings.
- Both D1 databases have 46 tables with matching table definitions.
- Production contains 11 specialist agents, 8 tasks, 1 project, plan/entitlement catalog, and treasury foundation.
- Production now has 2 AI managers, 2 explicit project-access grants, and 8 manager-to-task assignments.
- Production Worker serves the public homepage, PWA manifest, health API, user app, and protected owner routes.
- Production AI model `@cf/zai-org/glm-4.7-flash` was invoked successfully and returned Arabic response content.
- Fixed the AI request parameter: Workers AI accepts `max_tokens`; the previous `max_completion_tokens` parameter exhausted the model's reasoning budget and could return empty content. The staging and production Workers now use supported token limits.
- GitHub Actions run `51703570793` passed: staging and generated production syntax checks, runtime tests for both Workers, live production health/database check, homepage, PWA manifest, public bootstrap-helper route, and unauthenticated owner API rejection.
- Owner API is confirmed to reject unauthenticated requests with HTTP 401.
- Production database schema history has 13 recorded migrations; staging has 15. Their actual table definitions match, but the migration history still needs consolidation into version-controlled SQL.

## Required owner activation

- Production currently has zero user accounts and zero owner memberships. A public client-only helper is live at `/owner/bootstrap-helper`; it generates the token locally and displays the SQL needed to store only its hash in production D1.
- I did not copy the staging password hash or session into production. The production owner must initialize a new password through the one-time bootstrap flow.
- Do not send passwords, session cookies, API keys, or bootstrap secrets in chat. The owner bootstrap token must be provisioned through a secure owner-controlled channel before the private dashboard can be used.

## Feature gates intentionally left closed

- Public registration is closed.
- Real payment collection, wallet deposits, withdrawals, and payouts are disabled; treasury is ledger/simulation only.
- Autonomous external-tool execution is disabled. Current AI task execution produces and records plans; it does not silently modify repositories, publish content, or perform financial actions.
- Email password recovery remains unavailable until a verified email provider is configured.
- Live media, video generation, and other provider-dependent services remain disabled until their actual providers and secure storage are connected.

## Next execution order

1. Complete secure production owner bootstrap and verify login/logout/password change.
2. Test owner AI assistant and task runner through authenticated production requests.
3. Consolidate the 15-version D1 schema into reproducible SQL migrations and add migration tests.
4. Add tenant-isolation, session, rate-limit, approval, and ledger integration tests.
5. Connect GitHub and other external tools through explicit per-user OAuth/connector grants before enabling autonomous agents.
6. Verify the intended custom domain and search indexing separately.

## Release rule

A commit is not a deployment. A deployment is not proof of runtime correctness. Keep build, deployment, runtime, and feature activation states distinct.
