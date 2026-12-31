# OQ VARENTO — Billing and payout architecture draft (HOLD)

**Status: DESIGN_ONLY / HOLD / UNAVAILABLE.** This document is a future architecture proposal only. It adds no billing code, provider credentials, payment endpoints, D1 schema, feature activation, charges, payouts or entitlements.

## 1. Closed-by-default server policy

Required defaults:
- `BILLING_ENABLED=false`
- `BILLING_CHECKOUT_ENABLED=false`
- `BILLING_PAYOUTS_ENABLED=false`
- `BILLING_ENTITLEMENTS_ENABLED=false`
- `BILLING_PROVIDER_WEBHOOKS_ENABLED=false`

Effective state remains `HOLD / UNAVAILABLE`. Client flags are presentation hints only; every server operation must deny unless server policy, tenant policy, provider verification and owner authorization all pass. This design does not touch `billing`, `wrangler.production.toml`, `.github/workflows/ci.yml`, or migrations 0020/0032/0033/0034/0035.

## 2. Owner settings: extensible payout-channel registry

Use typed provider-backed records, not free-form destination strings:
- `payout_channel_id`, `tenant_id`, `provider_code`, `rail_type`, opaque `provider_recipient_token`, `masked_destination`, `currency`, `verification_state`, `status`, `created_by`, `verified_at`.
- Supported rail classes may include regulated bank transfer, regulated wallet payout and card-settlement provider, subject to future provider/compliance approval.
- Store only provider-issued references and masked display data; never store raw card, bank-account or wallet numbers as payout authorization.
- Lifecycle: `PENDING_OWNER_VERIFICATION -> VERIFIED -> ACTIVE`; also `SUSPENDED` / `REVOKED`. A typed destination cannot activate itself.
- Enrollment and every destination/provider/currency change require authenticated owner, fresh Step-up/2FA, provider-side ownership verification, exact tenant match and append-only audit event.
- Payouts can target ACTIVE verified channels only. No bulk-open action and no inferred default destination. Require maker/checker review for first payout or material destination change.

## 3. User dialog: service activation / subscription

The dialog creates a provider intent using hosted checkout/tokenization or an explicitly verified mandate. It must never collect raw payment credentials.

Potential approved integration classes: tokenized cards; regulated wallet authorization; documented bank-transfer reference/virtual account with trusted reconciliation. Reject raw withdrawal based only on a typed bank-account or wallet number: free text is not a debit mandate.

Proposed intent fields: `payment_intent_id`, `tenant_id`, `user_id`, `plan_id`, `amount_minor`, `currency`, `provider_code`, `provider_intent_ref`, `provider_mandate_ref`, `idempotency_key`, `status`, `settlement_ref`, `settled_at`.

Strict state machine:

```text
PENDING_CONFIRMATION -> SETTLED -> ENTITLEMENT_ACTIVE
         |                 |
         +-> FAILED        +-> REVERSED (separate compensating flow)
         +-> EXPIRED
```

- `PENDING_CONFIRMATION`: provider intent/mandate exists; no paid entitlement or vault unlock.
- `SETTLED`: only authenticated provider webhook verification and/or trusted reconciliation can confirm exact provider reference, amount, currency, tenant and intent. Browser redirect/client assertion is not proof.
- `ENTITLEMENT_ACTIVE`: only after the server activation gate commits verified settlement and durable audit evidence.
- No direct PENDING-to-ACTIVE transition. Duplicate/out-of-order events are idempotent; reversals preserve history.

## 4. Restricted review/processing worker

The worker is a constrained state-machine processor, not an employee with direct tools or unrestricted payment credentials:
- No direct tool permissions, raw provider secrets, feature-flag authority, tenant override or payout-destination authority.
- Every job carries immutable `tenant_id`, `payment_intent_id`, `idempotency_key`, provider event reference and correlation/audit reference.
- Enforce idempotency per tenant and operation. Reusing a key with a different intent, amount, currency or tenant is a hard conflict.
- Tenant scope is derived from verified server context, never trusted from user payload.
- Provider calls remain unavailable under HOLD. Future activation requires owner-approved allowlisted provider and narrowly scoped service mediation.

## 5. Fail-closed pre-activation gate

Before activating any subscription benefit, feature or vault entitlement, one server-side gate must verify:
1. Provider settlement is authenticated and final; amount, currency and provider reference exactly match the intent.
2. Idempotency key has not been consumed by a different settlement/operation; duplicate delivery returns the prior result without repeating side effects.
3. Verified session tenant, intent tenant, provider metadata tenant and target-resource tenant all match.
4. Plan/price and entitlement target remain valid and explicitly allowed.
5. Append-only `audit_log` event is durably recorded **before** entitlement activation; audit failure aborts.
6. Audit + state transition + entitlement update commit atomically where supported; otherwise use an outbox/reconciliation protocol that never exposes entitlement before durable audit evidence.
7. Vault remains denied unless the same entitlement gate succeeds and the separate Local Vault Bridge policy permits access.

Any missing evidence, timeout, provider uncertainty, tenant mismatch, idempotency conflict or audit failure returns HOLD; never optimistic success.

## 6. Audit events

Append-only events cover payout-channel create/verify/activate/suspend/revoke; Step-up outcomes; intent create/expire/fail; webhook accept/reject; settlement reconciliation; idempotency conflicts; entitlement activation/reversal; payout request/review/settlement. Record actor, tenant, resource, event, timestamp, correlation ID, masked/hashed provider reference and decision reason. Never log PAN, CVV, full bank/wallet numbers, access tokens or provider secrets.

## 7. Explicit non-goals and release gates

This draft does not implement checkout, payment collection, payout execution, revenue reporting, paid fallback, entitlement unlock, vault unlock, provider integration, billing schema or deployment. All remain `HOLD / UNAVAILABLE`. Future implementation requires separate threat model, provider/compliance review, schema and migration review, replay/idempotency tests, tenant-isolation tests, 2FA tests, audit-failure tests, signed-webhook tests and explicit owner approval. Local Vault Bridge remains fail-closed until Migration 0032 repair and isolated backup/restore rehearsal are independently verified.

## 8. Post-activation reversal and entitlement compensation

A provider reversal, chargeback, confirmed refund, or authoritative settlement correction received after `ENTITLEMENT_ACTIVE` must enter a separate compensating workflow; it must never rewrite or delete the original settlement or activation history.

- Record the verified reversal as a new append-only event linked to the original intent, settlement, tenant, provider event and entitlement.
- Move the entitlement into an explicit restricted state such as `SUSPENSION_PENDING` while the compensation decision is evaluated. The restricted state must deny new use of the affected paid capability; it must not silently grant or extend access.
- After an authenticated, tenant-scoped decision, transition to `ENTITLEMENT_SUSPENDED` or `ENTITLEMENT_REVOKED` as policy requires. Preserve the original `ENTITLEMENT_ACTIVE` event and append the compensating decision and resulting state transition.
- If a reversal is rejected or corrected by the provider, append that outcome and restore access only through a separately authorized, audited transition. Never erase the reversal event.
- Repeated or out-of-order reversal events use the same tenant-scoped idempotency contract below. Conflicting amounts, currencies, settlement references or provider event identities return HOLD for manual review.
- No reversal or compensation path may bypass the server-side audit gate, tenant isolation, owner policy, or Local Vault Bridge denial policy.

## 9. Database-level idempotency and crash-safe retries

This is a future logical contract, not a statement about the current Staging schema and not an assumption that any Migration 0034 column or object exists.

- Before processing an operation, persist its idempotency identity under a database-enforced atomic uniqueness constraint on `(tenant_id, idempotency_key)`. The constraint must be enforced by the database, not by a read-then-write application check.
- The idempotency record must bind the key to an operation type and immutable request fingerprint covering the payment intent, amount, currency, provider reference and relevant target. Reuse of the same key with a different tenant, operation or fingerprint is a hard conflict and returns HOLD.
- The logical record may be implemented in a separately reviewed future schema/table if the existing schema lacks suitable fields. Any schema or migration proposal requires its own review and explicit approval; do not infer, add, or rely on Migration 0034 fields as part of this documentation.
- Claim creation and the local state transition/outbox enqueue must be atomic where supported. A concurrent duplicate must observe the existing claim/result rather than create a second operation.
- On a worker crash before a durable result exists, a retry may resume only the same bound operation using a lease/claim-expiry or equivalent compare-and-swap protocol. It must re-check the request fingerprint and provider event identity before continuing.
- On a crash after the provider has acted but before local completion is recorded, retry using the provider's idempotency facility and stable provider request key, then reconcile the authoritative provider result. If the provider offers no safe idempotency/reconciliation mechanism, stop in HOLD for controlled manual reconciliation; never blindly issue a second charge or payout.
- Persist terminal outcomes and their audit references. A completed duplicate returns the prior durable outcome without repeating side effects. Timeouts and ambiguous outcomes remain pending/HOLD until reconciled; they are not treated as success.
- Retention, key expiry and reuse rules must prevent a key from becoming reusable while a delayed webhook, retry, reversal or reconciliation can still refer to the original operation.

## 10. Provider recipient token classification and data minimization

`provider_recipient_token` is opaque by format, not automatically non-sensitive by capability.

- If possession of the token can authorize, redirect, modify or execute a payout, treat it as a secret credential: keep it in an approved secret store or equivalent isolated secret boundary, encrypt it at rest and in transit, tightly scope access, rotate/revoke it through the provider, and never expose it to clients, employees, TTS, logs or ordinary application records.
- If the provider documents that the value is a non-authorizing reference, it may be stored as a restricted identifier only after that property is verified and documented. A masked destination is display-only and is never an authorization factor.
- Never collect or persist raw card numbers, CVV, full bank-account numbers, full wallet numbers, raw credentials or equivalent payment secrets as payout authorization.
- Apply the same prohibition to application logs, structured logs, traces, analytics, metrics labels, exception messages, error responses, crash reports, support exports, audit payloads and backups. Redact at the source; do not rely only on downstream log filters.
- Audit events may contain a non-reversible or keyed reference fingerprint, masked display value, event identity and decision metadata, but never the token itself or raw financial credentials. Backup and restore workflows must preserve the secret boundary and must not create plaintext copies.
- If token capability or classification is unknown, fail closed: classify it as a secret and keep payout operations unavailable pending provider documentation and security review.

## 11. Durable audit and entitlement visibility contract

The invariant is: no observer or downstream service may see `ENTITLEMENT_ACTIVE` unless the corresponding verified settlement and durable append-only audit evidence are already committed.

- Prefer one database transaction that verifies the final settlement, consumes the tenant-scoped idempotency claim, appends the audit event, records the state transition and makes the entitlement visible atomically.
- If the audit store and entitlement store cannot participate in one transaction, use a durable outbox/inbox or equivalent recoverable protocol. First persist the verified decision and audit event durably; only then may a separately idempotent activation step publish `ENTITLEMENT_ACTIVE`.
- Model intermediate work as non-entitled states (for example, `ACTIVATION_PENDING_AUDIT`); all authorization and feature checks must deny while in an intermediate state.
- If audit persistence, transaction commit, outbox delivery, or read-after-write verification is uncertain, keep the entitlement non-active and return HOLD. A timeout must never be interpreted as a successful audit write.
- Enforce the invariant at the authoritative server-side entitlement read/authorization boundary, not only in the worker that performs activation. Cache invalidation and replicas must not expose an uncommitted or unaudited active state.
- Reconciliation may complete or compensate an interrupted operation only from durable evidence, under the same tenant scope and idempotency key. It must append correction events rather than rewriting history.

## 12. Tenant-isolation proof gate — deferred Tenant A/B negative tests

Tenant isolation is a release prerequisite, not an assumption inferred from carrying a `tenant_id` field.

- The negative Tenant A/B test suite recorded as Manifest gap #6 remains `DEFERRED` until a separately approved isolated restore target exists and is independently verified.
- On that isolated target, synthetic Tenant A and Tenant B identities and resources must prove that cross-tenant reads, writes, webhook correlation, idempotency-key reuse, settlement reconciliation, entitlement activation, reversal and payout-channel access are denied.
- Include attempts to substitute tenant identifiers in client payloads, provider metadata, job messages, retries and outbox records. Tenant scope must derive from verified server-side identity and immutable server-side bindings.
- Assert explicit deny outcomes and absence of cross-tenant side effects or information leakage in responses, logs and audit metadata. Test both direct access and indirect identifier/reference substitution.
- A passing test report must identify the isolated target, schema/version, test fixtures, test run and evidence location. No production or source-Staging tenant data may be used as synthetic fixtures.
- Until the negative suite passes and is reviewed, all tenant-sensitive payment, payout and entitlement paths remain HOLD / UNAVAILABLE.

## 13. Activation dependency: Migration 0032 repair and isolated backup/restore

The activation gate is blocked until the independent prerequisites below are satisfied; this section does not authorize any of them.

- Migration 0032 nonce index, nonce-generation trigger, immutable-binding/input-guard/scope triggers and associated signed-approval protections must be reconciled against their canonical definitions and verified on an approved isolated rehearsal target.
- The Staging backup readiness conditions 1–4 remain `HOLD` until all five operator handoff evidence fields are completed and independently verified outside this session. The five fields are operator identity/approval reference, installed Wrangler version, managed AES-256 key reference and authorization evidence, D1 bookmarks with UTC timestamps, and export SHA-256 plus managed-key decrypt/byte-comparison evidence.
- A successful isolated backup/restore rehearsal must prove integrity and schema/object parity without changing source Staging. The seven-gap Manifest remains authoritative; in particular, gap #6 remains deferred until the Tenant A/B negative tests pass.
- No entitlement activation, payout, checkout, provider call, vault unlock, billing enablement or deployment may be enabled merely because a design review or CI check passes.
- Until every separately approved prerequisite is verified, the server-side activation gate returns HOLD / UNAVAILABLE and Local Vault Bridge remains `DENY_403_HOLD`.


