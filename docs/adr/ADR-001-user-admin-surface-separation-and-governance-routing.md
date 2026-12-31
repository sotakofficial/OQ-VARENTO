# ADR-001: User/Admin Surface Isolation and Governance Tree Routing

- **Project:** OQ VARENTO
- **Status:** Proposed design contract; not an implementation or deployment claim
- **Baseline:** `main@01f7a48b94642492338a46da5c68ebae87fd9036`
- **Scope:** User web/mobile and owner/admin web/mobile surface boundaries

## Decision

OQ VARENTO has two independent product-surface layers. They may coordinate through explicit, authenticated server contracts, but they are not one application shell and must not share bundled administrative UI.

### Layer U — User surfaces

- User website and user mobile application are the only clients in this layer.
- They share the authenticated user's account/session model and user-facing conversation state.
- The user chat and its logo-bearing side drawer are independently rendered and synchronized only within the authenticated `tenantId`.
- The user client receives user-scoped API contracts and capabilities only.
- No owner/admin route, navigation item, component, screen, module, permission grant, or administrative client code may be included in the user bundle.

### Layer A — Control-center surfaces

- Control-center website and control-center mobile application are the only clients in this layer.
- They share the verified owner/manager identity model, administrative conversation state, and administrative logo-bearing drawer.
- Administrative access requires the designated owner/admin authentication flow, verified JWT, Step-up/2FA where required, tenant/scope authorization, and append-only `audit_log` evidence.
- Administrative clients receive only explicitly authorized control-center contracts.
- Control-center UI and its dependencies remain outside user web/mobile build graphs.

## Governance Tree Routing

Administrative control and supervision must travel through an explicit Governance Tree Routing layer:

1. The control-center client authenticates independently and obtains a server-verified principal and scope.
2. The routing layer resolves the allowed governance node, action, tenant, project, and target server-side. Client-supplied scope is never authoritative.
3. A policy gate checks role, tenant/project scope, JWT validity, Step-up/2FA freshness, action risk, and required approval/audit prerequisites.
4. Only the approved control-center API contract can dispatch the action to its designated service boundary.
5. The result and decision metadata are recorded through the approved audit path. No raw secrets are copied into chat, telemetry, or audit payloads.
6. The user layer has no route, token exchange, import, or UI affordance that can invoke this administrative routing tree.

This routing is a control-plane boundary, not a reason to embed owner controls or administrative components into the user application.

## Isolation and denial contract

- Missing, invalid, expired, or absent authentication: reject with **401**.
- Authenticated principal attempting a cross-layer, cross-tenant, cross-project, or ungranted administrative operation: reject with **403**.
- All scope resolution is server-side and fail-closed. Never infer authority from URL shape, client state, a user-supplied `tenantId`, or a shared chat session.
- User and control-center sessions, cookies, tokens, chat histories, drawers, caches, service workers, and client storage are isolated.
- No user-to-admin or admin-to-user session reuse or implicit privilege elevation.
- A shared low-level design-token package may be considered only if it contains no role-specific screens, routes, navigation, policy logic, or privileged behavior. Administrative UI components are not imported into or bundled with user clients.
- Build-time dependency checks and runtime negative tests must prove that the user bundles contain no control-center modules and that cross-layer requests fail with 401/403.

## Chat and side-drawer synchronization

- Layer U synchronizes only its user account, user conversations, and user logo-bearing drawer under the current tenant.
- Layer A synchronizes only its owner/manager account, administrative conversations, and administrative drawer under its verified administrative scope.
- The two synchronization domains use separate stores, APIs, cache keys, session namespaces, and authorization checks.
- A message, drawer state, route, or identity from one layer must never hydrate or mutate the other layer.

## Acceptance evidence required before implementation is called complete

1. Separate web and mobile package/build entry points for Layer U and Layer A.
2. Dependency-graph or bundle inspection proving no admin modules in user artifacts.
3. Authentication tests proving 401 for missing/invalid credentials.
4. Authorization tests proving 403 for cross-layer, cross-tenant, cross-project, and insufficient-scope attempts.
5. Session, chat-history, drawer-state, cache, and service-worker isolation tests.
6. Owner/admin JWT + Step-up/2FA and append-only audit tests for privileged control-plane actions.
7. A reviewed route/policy matrix mapping each governance-tree action to its exact scope and required approval.

## Explicit non-goals and current safety boundary

This ADR changes design documentation only. It does not create routes, grant permissions, enable integrations, change authentication, or claim that surface separation is fully implemented.

The existing baseline and safety states remain authoritative: `main` is unchanged; PR #168 remains Draft; Local Vault Bridge remains `DENY_403_HOLD`; the 46 tools remain `HOLD / REFERENCE_ONLY / DISABLED`; Billing, deployment, and external integrations remain `HOLD / UNAVAILABLE`. No D1, migration, CI, Wrangler, or runtime security configuration is changed by this design decision.
