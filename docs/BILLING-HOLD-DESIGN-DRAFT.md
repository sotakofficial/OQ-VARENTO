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
