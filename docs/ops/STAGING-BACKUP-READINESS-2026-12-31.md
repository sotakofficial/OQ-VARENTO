# OQ VARENTO — Staging backup readiness and gap manifest

**Recorded against main baseline:** `89beab222f2c6a2bbc9d8740cfbbae4688d3a062`  
**Date:** 2026-12-31  
**Mode:** Documentation and verification only. Automatic repair is prohibited. Stop immediately on any conflict.

## Backup approval record — conditions 1–4

**Status: HOLD**

Conditions 1–4 remain on HOLD until an approved operator workstation is available with Wrangler already installed (invoke `wrangler` directly; do not use `npx`), the operator identity and approval reference are supplied, an authorized managed AES-256 recovery-key reference is supplied, and a supported method for recording D1 bookmarks immediately before and after export is established.

Do not use interactive `gpg --symmetric` as a substitute for the managed-key process. Never record or disclose key material, passphrases, credentials, or secret values.

### Unified operator handoff — five fields

The operator must complete this table outside this ChatGPT session, from the approved workstation, and retain the evidence in the authorized recovery vault. Until all five fields are complete and independently verifiable, conditions 1–4 remain HOLD.

| # | Required field | Operator-provided value / evidence |
|---|---|---|
| 1 | Operator identity / approval reference | **PENDING — complete outside session** |
| 2 | Installed Wrangler version (direct `wrangler --version`, no `npx`) | **PENDING — complete outside session** |
| 3 | Managed AES-256 key reference only (name/ID; no key material) and authorization evidence | **PENDING — complete outside session** |
| 4 | D1 bookmark immediately before and after export, with UTC timestamps | **PENDING — complete outside session** |
| 5 | Export SHA-256 and verification evidence: decrypt completed using the managed-key workflow and byte-for-byte comparison passed | **PENDING — complete outside session** |

No export, backup artifact creation, encryption, decryption, restore, D1 write, migration, temporary database creation, or deployment is recorded as completed. The handoff table is a template, not evidence of execution or approval.

## Seven-gap manifest

| # | Gap | Status |
|---|---|---|
| 1 | Reconcile `idx_repository_signed_approval_nonce` with the canonical predicate and verify uniqueness/scope. | OPEN |
| 2 | Reconcile `trg_repository_signed_approval_nonce` with the canonical post-insert nonce-generation behavior. | OPEN |
| 3 | Verify signed-approval immutable-binding, nonce, input-guard, and tenant/project/employee scope triggers against the canonical definitions. | OPEN |
| 4 | Verify the presence and effective behavior of `global_kill_state` and the global/tenant Kill Switch gates. | OPEN |
| 5 | Verify the six DispatchStore fields and related 0034 objects are present only in the approved isolated rehearsal target; they are not confirmed on source Staging. | OPEN |
| 6 | Run synthetic Tenant A/B negative isolation tests on a separately approved isolated restore target. | DEFERRED |
| 7 | Compare schema, migrations, columns, indexes, triggers, foreign keys, row counts, and Kill Switch state between source and isolated target. | OPEN |

## Guardrail verification

Verified against the current `main` source at the time of this documentation update:

- Local Vault Bridge: denial path remains `DENY_403_HOLD`; successful secret delivery is restricted to the verified owner's local session. No employee, TTS, or external-channel secret forwarding is enabled.
- Requested 46 owner-supervised reference tools: `HOLD / REFERENCE_ONLY / DISABLED`; registry validation requires exactly 46 requested tools, and external execution, network fetch, and secret forwarding are disabled.
- Billing, monetization, external integrations, and deployment: `HOLD / UNAVAILABLE`.
- PR #168: open Draft; documentation-only proposal, not merged.

## Explicit non-actions

No export was run. No temporary D1 database was created. No restore was performed. Migrations 0032–0035 were not applied. No deployment was performed. No changes were made to `wrangler.production.toml`, `.github/workflows/ci.yml`, or the billing implementation.

This manifest records readiness gaps and an operator handoff template; it does not authorize export, restore, migration, billing activation, or deployment.
