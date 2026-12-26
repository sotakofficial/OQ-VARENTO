# OQ VARENTO — P0 Security Rollout

## Scope and runtime

This P0 package targets the existing Cloudflare Worker + Cloudflare D1 runtime. It does not introduce PostgreSQL, a replacement worker, a paid provider, or a production deployment.

Canonical mobile routes are declared in `packages/sdk/src/api-contracts.ts` and dispatched by the Worker through `cloudflare/src/routes/p0-router.ts`:

- User: `/api/v1/user/conversations`, `/api/v1/user/conversations/:id/messages`, `/api/v1/user/channels/audit`.
- Owner: `/api/v1/owner/approvals/decision`, `/api/v1/owner/kill-switch`, `/api/v1/owner/policies/billing-lock`, `/api/v1/owner/security/scan`.
- Owner step-up: `/api/v1/owner/auth/mfa/totp/enroll`, `/api/v1/owner/auth/mfa/totp/confirm`, `/api/v1/owner/auth/step-up/challenge`, `/api/v1/owner/auth/step-up`.

Legacy user conversation routes remain cookie-session scoped. The legacy owner approval decision route now requires a fresh D1 step-up session and refuses repository-write decisions; repository approvals must use the signed v1 route.

## Required Worker secrets

Configure these as Cloudflare Worker secrets, never as committed `vars`:

| Secret | Purpose |
|---|---|
| `USER_JWT_HS256_SECRET` | Verify user JWT signatures |
| `OWNER_JWT_HS256_SECRET` | Verify owner JWT signatures |
| `TOTP_ENCRYPTION_KEY` | Base64url-encoded 32-byte AES-GCM key for TOTP secrets |
| `APPROVAL_HMAC_SECRET` | HMAC-SHA256 verification key shared with the trusted approval-signing service |

The staging configuration binds the existing `oq-varento-staging-global-kill-switch` KV namespace as `GLOBAL_STATE` and pins `BILLING_KILL_LOCK=true`, `ALLOW_PAID_FALLBACK=false`, `APPROVAL_HMAC_KEY_VERSION=v1`, and the WebAuthn RP/origin. The signing service must store the same key version in `repository_signed_approvals.signing_key_version` and produce `payload_sha256` and `signature_b64` over the canonical UTF-8 JSON object in this order: `project_id`, `repo_url`, `branch`, `commit_sha`, `expires_at`, `nonce`.

Optional WebAuthn requires `WEBAUTHN_RP_ID` and `WEBAUTHN_ORIGIN`, plus an enrolled credential with an ES256 or RS256 public JWK in `owner_mfa_credentials`. Assertions are checked against the one-time D1 challenge, origin, RP ID hash, UP/UV flags, signature and authenticator counter. No text/sample proof is accepted.

## D1 migration and owner trust policy

Staging D1 currently reports schema version 31. Its live schema has the signed-approval nonce, owner MFA credentials, step-up session records and append-only audit log, but the live database is missing `global_kill_state` and `owner_step_up_challenges`. Apply migration `0032_p0_runtime_schema_compatibility_and_kill_state.sql` to Staging before deploying the Worker; it creates those missing tables, installs replay/audit triggers, and adds HS256 to the existing auth trust allowlists. Do not apply migrations or deploy to Production as part of this branch-only task.

Migration 31 seeds owner and personal `auth_trust_policies` rows with their exact issuer/audience and enables those exact trust entries. Migration 32 upgrades existing trust entries to include HS256 while preserving their enabled state, and creates the missing global kill-state and WebAuthn challenge tables on older D1 installations. JWT authentication still fails closed until the corresponding Worker signing secret is provisioned; owner JWTs must also match the enabled D1 owner trust policy. User JWTs must use `iss=oq-user-auth` and `aud=oq-user-apps`; owner JWTs must use `iss=oq-owner-auth` and `aud=oq-owner-apps`.

TOTP enrollment is a two-step server flow: call `/api/v1/owner/auth/mfa/totp/enroll` with a recently authenticated owner JWT, add the returned otpauth URI to an authenticator, then confirm with the current numeric code at `/api/v1/owner/auth/mfa/totp/confirm`. The secret is encrypted before persistence and never written to audit logs. Step-up grants last five minutes and TOTP time steps cannot be replayed.

## Kill switch behavior

Activation writes the D1 singleton `global_kill_state` before changing queue state, mirrors `global_kill_switch=1` to the optional `GLOBAL_STATE` KV binding when configured, enables the tenant runtime stop, cancels queued/scheduled/running jobs and tasks, cancels manager assignments, and writes an `audit_logs` record. The scheduled Worker refuses to recover or claim work while the global state is active.

Release requires an owner JWT, a fresh server-verified TOTP/WebAuthn step-up, and the exact confirmation `RELEASE GLOBAL KILL SWITCH`. Release does not resume cancelled work or clear tenant runtime stops. Billing remains locked.

## Verification

Run the repository CI checks. The P0 Vitest suite covers user-to-owner route denial, wrong issuer rejection, mock 2FA rejection, an RFC 6238 test vector, HMAC rejection, expiry, commit binding, replay, successful signed approval consumption/audit, paid checkout/fallback denial, kill-switch queue cancellation, and triple-key isolation. The SQLite migration test covers D1 schema compatibility, nonce uniqueness, disabled owner trust defaults, MFA state and audit persistence.

## Live activation remains separate

This branch does not deploy the Worker, apply migration 31 to Staging/Production, create a KV namespace, configure Worker secrets, enable owner trust policy rows, enroll owner credentials, or change Production. Those are live-account actions and must be completed and smoke-tested in Staging before any production promotion.
