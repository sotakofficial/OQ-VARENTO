# OQ VARENTO — Phase 5 Security, Financial and Execution Controls

**Implementation target:** Cloudflare Workers + D1. This is intentionally D1/SQLite-native; PostgreSQL 16 + pgvector + PostgreSQL RLS would create a second source of truth beside the accepted architecture. Vector retrieval remains behind an adapter until a separately approved migration plan exists.

## Migration 0030

- auth_trust_policies stores separate issuer and audience values for the owner and personal session surfaces. Policies are disabled by default; an owner/admin is required to configure them.
- agent_runtime_controls.billing_kill_lock_enabled defaults to 1 (locked) for every tenant. A runtime must fail closed when the column is missing, set, or unreadable. Unlocking is a separate owner-approved operation; it is not implied by provider registration.
- repository_signed_approvals binds a one-time approval to tenant, project, employee, repository owner/name, exact branch, exact commit SHA, tests-manifest SHA-256, payload SHA-256, signature, key version, and expiry. The signing key itself must remain in Worker secrets. The binding is immutable after consumption.
- employee_role_catalog seeds EMP-023 as a least-privilege security engineering role. It can inspect evidence, run approved security tests, and recommend/activate an emergency stop; it cannot approve its own changes, read secret values, grant credentials, change/deploy Production, or bypass owner approval.

## Authentication and authorization contract

1. Owner and personal surfaces have distinct issuer and audience pairs. Validate issuer, audience, signature algorithm allowlist, expiry, not-before, issued-at age, and key ID at the trusted authentication boundary.
2. Resolve tenant_id, project_id, and employee_agent_id from the authenticated server-side principal and selected project/employee. Reject caller-supplied scope overrides.
3. D1 has no PostgreSQL RLS. Every tenant-owned read/write must include a session-derived tenant predicate, and write-side triggers/composite relationships must reject cross-tenant references. Negative tests are mandatory.
4. Never store bearer tokens, API keys, signing keys, OAuth refresh tokens, or provider secrets in D1, logs, audit records, or model context.

## REST contract additions for the execution-control layer

- GET /api/v1/security/auth-trust-policies: owner-only, returns issuer/audience identifiers and policy state; never returns signing material.
- PUT /api/v1/security/auth-trust-policies/{surface}: owner-only, requires an idempotency key and explicit owner re-authentication; surface is owner or personal. A policy change invalidates sessions minted under the prior policy.
- GET /api/v1/finance/control: owner-only, read-only status of the billing kill-lock and reason.
- POST /api/v1/finance/control/lock: owner-only, idempotent emergency lock. Locking must always be available, including when billing/provider services fail.
- POST /api/v1/finance/control/unlock: owner-only, requires fresh re-authentication, exact-scope signed approval, verified provider status, and a successful dry-run/reconciliation preflight. Deny by default.
- POST /api/v1/repository-approvals: creates an approval signature over a canonical payload containing tenant/project/employee/repository/branch/commit/tests-manifest/expiry. The signing service signs with a versioned Worker secret; the client never supplies the signature.
- POST /api/v1/repository-approvals/{id}/consume: internal executor only; verifies HMAC in constant time, exact repo/branch/commit/test hash, tenant/project/employee scope, expiry, pending owner approval, and one-time consumption before any GitHub write.

All writes require bounded payloads, Idempotency-Key, request correlation, audit metadata, and explicit capability checks. No generic endpoint may unlock billing or authorize Production.

## WebSocket contract

- POST /api/v1/realtime/ticket issues a cryptographically random, single-use ticket with a maximum 60-second lifetime, bound to tenant, principal, surface, conversation, and allowed event topics.
- The client presents the ticket only in the WebSocket Sec-WebSocket-Protocol handshake (not in URL query strings, cookies, or logs). The server consumes it atomically before accepting the socket.
- Reconnect requires a fresh ticket. Tickets cannot be replayed, transferred across tenants, or used to change conversation/project scope.
- Events carry an opaque event ID, event type, timestamp, and bounded JSON payload. Authorization is rechecked for privileged events and before every server-side action.

## Acceptance gates

1. Apply migration 0030 to an isolated SQLite baseline and run the new migration tests plus the full existing CI suite.
2. Apply to Staging only after CI passes; read back the migration row, lock defaults, trust policies, role seed, triggers, and indexes.
3. Add runtime enforcement and endpoint handlers in a separately tested slice. The schema alone does not make an endpoint live.
4. Keep Production schema, Worker, billing, provider connections, and publishing unchanged until Staging E2E and separate owner-signed approval.
5. PostgreSQL/pgvector adoption requires a separate dual-write, backfill, consistency, rollback, and cutover plan; do not silently create a parallel database.


## Staging application and read-back — 2026-12-26

Migration 0030 was applied to the Staging D1 database after CI run #51989053886 passed. Read-back confirms schema version 30, all existing tenant runtime-control rows have billing_kill_lock_enabled=1, EMP-023 is seeded with the documented least-privilege policy, and the trust-policy/signed-approval tables and guards exist. Production was not changed.

This confirms the database layer only. JWT claim validation, billing control endpoints/enforcement, HMAC signing and approval consumption, and live WebSocket ticket handling are not represented as complete by this migration.
