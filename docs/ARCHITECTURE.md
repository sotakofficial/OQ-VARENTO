# OQ VARENTO — Initial architecture

## Runtime boundary

The Cloudflare Worker is the HTTP/API boundary. D1 is the relational persistence layer. Browser/mobile clients must call authenticated API endpoints; privileged operations must never be implemented solely in client code.

Before implementation, inspect the existing deployed Worker and D1 schema. Do not recreate or reset existing resources.

## Logical modules

- Identity: users, credentials, sessions, recovery, MFA-ready design.
- Authorization: roles, permissions, tenant membership, project scopes, policy evaluation.
- Personal manager: user-facing conversation and intent routing.
- System manager: platform-level orchestration and policy oversight; separate identity and permissions from the personal manager.
- Agent registry: agent definitions, capabilities, version, status, and allowed tools.
- Task orchestration: queueable tasks, dependencies, assignment, retries, timeouts, approvals, and execution records.
- Projects: isolated workspaces, assets, environments, and collaborators.
- Owner console: account health, workforce, task oversight, policy, usage, and audit review.
- Sandbox: isolated staging data and previews; promotion requires tests and approval.
- Wallet and entitlements: append-only ledger, idempotent payment events, balance derivation, deposits, withdrawals, and subscription access.
- Trust and safety: moderation, abuse reporting, policy enforcement, and escalation.
- Privacy: data classification, retention, export, deletion, and access logging.
- Observability: structured logs, metrics, traces, and incident records.

## Security invariants

1. Deny by default; authorize every request server-side.
2. Resolve tenant and actor identity from verified session claims, never caller-supplied IDs alone.
3. Every tenant-owned query must be scoped to the authenticated tenant and checked for ownership.
4. Separate personal-manager permissions from system-manager privileges.
5. Agents receive least-privilege, short-lived tool grants; no implicit owner access.
6. Require approval for destructive, financial, external-publication, or production-release actions.
7. Use idempotency keys for payment callbacks and task retries.
8. Store secrets only in platform secret storage; never in source control or D1 plaintext.
9. Keep an immutable or append-only audit trail for privileged and financial events.
10. Treat prompts, retrieved documents, tool outputs, and user uploads as untrusted data.

## Data and API evolution

- Version migrations; never edit an already-applied migration.
- Review schema changes against current production schema first.
- Validate inputs at the API boundary and return stable error shapes.
- Use explicit API versioning for breaking changes.
- Do not expose internal agent prompts, credentials, or cross-tenant data to clients.

## Deployment model

Development → isolated staging → test/approval gate → production.

Production migrations and deployments must be deliberate, observable, and reversible where technically possible. Never auto-promote untested agent-generated code.
