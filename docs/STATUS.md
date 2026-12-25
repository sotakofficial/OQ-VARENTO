# Project status

Last checked: 2026-12-25

## Verified infrastructure

- GitHub repository: `sotakofficial/OQ-VARENTO`.
- Repository visibility: **public**.
- Production Worker: `oq-varento-core`, deployment `b9aad2fd-17af-4326-9d3b-43dbd4e8151b`.
- Production URL: https://oq-varento-core.sotakofficial1.workers.dev
- Staging Worker: `oq-varento-staging`, deployment `6a7d6195-e5ff-4747-9a13-ec361b2e3e00`.
- Production and staging each have their own D1 database and Cloudflare AI binding.
- Both databases have 46 tables and matching table definitions.
- Production D1 schema has 13 recorded migrations; staging has 15. Table definitions were compared and matched; migration history still needs consolidation in source control.
- Production Worker now runs the full staging application source transformed for the production tenant, project, cookie namespace, and environment labels.
- Production deployment ID after the upload: `ed72702e-3306-41fe-9ba0-8f8d4a9476dd`.
- Production bindings were read back and confirmed as AI plus the production D1 database.
- Production database has the seeded 11 specialist agents, 8 tasks, 1 project, plan/entitlement catalog, and treasury foundation.
- Two AI managers, two project-access grants, and eight manager assignments were added to the production tenant.
- A GitHub Actions workflow was added for syntax checks and live production smoke tests.

## Remaining activation gates

- Production owner account is not initialized yet. The production DB currently has zero users and zero owner memberships. The secure owner bootstrap must be completed by the owner with a new password; staging password hashes and sessions are not copied into production.
- Public registration remains closed.
- Payment collection, payouts, wallet deposits/withdrawals, and real financial transactions remain disabled.
- Autonomous agent external-tool execution remains disabled until sandbox execution, explicit permissions, approvals, and test coverage are completed.
- Runtime health and login smoke checks must pass in GitHub Actions. The current environment cannot directly browse the Workers.dev endpoint, so do not claim runtime smoke tests passed until the workflow result is read.
- Production domain/custom-domain attachment and Google indexing must be verified separately; do not infer them from the workers.dev URL.

## Next execution order

1. Read the GitHub Actions run result and fix any syntax/runtime failure.
2. Complete the one-time production owner bootstrap without transferring credentials from staging.
3. Verify owner login, logout, password change, and unauthorized access rejection.
4. Verify AI manager assistant requests, manager visibility, task listing, and approval controls.
5. Add reproducible, versioned D1 migrations for the existing 15-step schema history.
6. Complete automated tenant-isolation, session, rate-limit, and wallet-ledger tests.
7. Verify production public pages, PWA installability, and SEO endpoints.
8. Enable only the features whose integrations and acceptance tests are complete.

## Release rule

A commit is not a deployment. A deployment is not proof of runtime correctness. Report build, deployment, runtime, and feature-activation states separately.
