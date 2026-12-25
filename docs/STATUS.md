# Project status

Last checked: 2026-12-25

## Deployed and verified

- GitHub repository: `sotakofficial/OQ-VARENTO` (currently public).
- Production Worker: `oq-varento-core`.
- Production URL: https://oq-varento-core.sotakofficial1.workers.dev
- Latest production deployment: `9da81af8-041a-4e0e-8ef5-0bd97d63db47` (version `3155522a-5635-424e-8bd6-3f0453bf1686`, 100% traffic).
- Staging Worker: `oq-varento-staging`.
- Staging URL: https://oq-varento-staging.sotakofficial1.workers.dev
- Latest staging deployment: `adfec860-e077-4ef2-856d-25cbcef62d42` (version `fc243125-c5d3-4776-a450-c5accb8cb8c9`, 100% traffic).
- Both Workers have Cloudflare AI and their own isolated D1 database bindings.
- Both D1 databases have 46 tables with matching table definitions.
- Production contains 11 specialist agents, 8 tasks, 1 project, plan/entitlement catalog, and treasury foundation.
- Production now has 2 AI managers, 2 explicit project-access grants, and 8 manager-to-task assignments.
- Production Worker serves the public homepage, PWA manifest, health API, user app, and protected owner routes.
- Production AI model `@cf/zai-org/glm-4.7-flash` was invoked successfully and returned Arabic response content.
- Fixed the AI request parameter: Workers AI accepts `max_tokens`; the previous `max_completion_tokens` parameter exhausted the model's reasoning budget and could return empty content. The staging and production Workers now use supported token limits.
- GitHub Actions run `51703570793` passed: staging and generated production syntax checks, runtime tests for both Workers, live production health/database check, homepage, PWA manifest, public bootstrap-helper route, and unauthenticated owner API rejection.
- Owner API is confirmed to reject unauthenticated requests with HTTP 401.
- Added and applied migration 16 `tenant_bound_auth_sessions` to both production and staging. `auth_sessions.tenant_id` now scopes each session to one tenant; legacy unbound sessions were revoked rather than assigned an arbitrary tenant. Verified the new column and migration record in both databases, with zero active unbound sessions. The older migration histories still differ (production has earlier missing version records 14–15), so a full baseline reconciliation remains required.

## Latest security repair (2026-12-25)\n\n- Fixed tenant isolation for authenticated sessions. Owner and user session validation now requires the session tenant to match the membership tenant. User login stores the selected membership tenant on the session; owner bootstrap and owner login store the production/staging primary tenant.\n- Updated and deployed both Workers after applying the database migration.\n- Hardened JSON body parsing to enforce byte limits even when `Content-Length` is absent.\n- Made queued-task claiming atomic so concurrent owner requests cannot start the same task twice; if run-record initialization fails, the task is returned to the queue rather than left stuck as running.\n- Added regression tests for tenant-bound sessions, migration SQL, request-size limits, and atomic task claims. The GitHub Actions run lookup and commit status API returned no run/status for the latest connector-created commits. Cloudflare accepted and deployed both module versions, but the automated regression tests still need an actual Actions run.\n\n## Required owner activation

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
