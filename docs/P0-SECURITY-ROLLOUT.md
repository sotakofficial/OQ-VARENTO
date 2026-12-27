# OQ VARENTO — P0 Security Rollout

## Scope and runtime

This P0 package targets the existing Cloudflare Worker + Cloudflare D1 runtime. It does not introduce a replacement worker, a paid identity provider, or a production deployment.

Canonical mobile routes are declared in `packages/sdk/src/api-contracts.ts` and dispatched by the Worker through `cloudflare/src/routes/p0-router.ts`:

- User: `/api/v1/user/conversations`, `/api/v1/user/conversations/:id/messages`, `/api/v1/user/channels/audit`.
- Owner: `/api/v1/owner/approvals/decision`, `/api/v1/owner/kill-switch`, `/api/v1/owner/policies/billing-lock`, `/api/v1/owner/security/scan`.
- Owner step-up: `/api/v1/owner/auth/mfa/totp/enroll`, `/api/v1/owner/auth/mfa/totp/confirm`, `/api/v1/owner/auth/step-up/challenge`, `/api/v1/owner/auth/step-up`.

Legacy user conversation routes remain cookie-session scoped. The legacy owner approval decision route requires a fresh D1 step-up session and refuses repository-write decisions; repository approvals must use the signed v1 route.

## JWT signing and verification

Staging uses separate P-256 ES256 key pairs for owner and user authentication. The Worker issuer reads private JWKs only from `OWNER_JWT_PRIVATE_JWK` and `USER_JWT_PRIVATE_JWK` Worker secrets. The verifier reads corresponding public-only JWKS from `OWNER_JWT_PUBLIC_JWKS` and `USER_JWT_PUBLIC_JWKS` bindings. Each token includes a `kid`; issuer and audience remain surface-specific:

- User: `iss=oq-user-auth`, `aud=oq-user-apps`.
- Owner: `iss=oq-owner-auth`, `aud=oq-owner-apps`.

The issuer refuses to sign unless its private JWK matches exactly one public JWK in that surface's JWKS. Public JWKS must contain unique key IDs and no private parameters. The verifier accepts only explicitly trusted asymmetric algorithms and rejects HS256. No private key is committed to Git or exposed in a client bundle.

### Transition and rotation

There is no HS256 compatibility window: accepting HS256 would violate the PR #155 verifier contract. During the coordinated Staging cutover, old HS256 bearer tokens will be rejected; existing secure cookie sessions remain available and users can sign in again to receive ES256 tokens. Token lifetime remains 15 minutes.

For routine rotation, publish the new public key alongside the old key first, then switch the active private-key secret to the new key. Keep the old public key for at least 24 hours, then remove it after confirming all tokens signed by it have expired. Owner and user keys are always independent. A suspected compromise requires immediate removal of the affected public key and re-authentication.

## Required Worker bindings

Configure these on Staging only, never as committed `vars`:

| Binding | Purpose |
|---|---|
| `OWNER_JWT_PRIVATE_JWK` | Owner ES256 private signing JWK (secret) |
| `USER_JWT_PRIVATE_JWK` | User ES256 private signing JWK (secret) |
| `OWNER_JWT_PUBLIC_JWKS` | Owner public verification JWKS |
| `USER_JWT_PUBLIC_JWKS` | User public verification JWKS |
| `TOTP_ENCRYPTION_KEY` | Base64url-encoded 32-byte AES-GCM key for TOTP secrets |
| `APPROVAL_HMAC_SECRET` | HMAC-SHA256 verification key shared with the trusted approval-signing service |

The staging configuration binds the existing global kill-switch KV namespace as `GLOBAL_STATE` and pins `BILLING_KILL_LOCK=true`, `ALLOW_PAID_FALLBACK=false`, `APPROVAL_HMAC_KEY_VERSION=v1`, and the WebAuthn RP/origin. The signing service must store the same key version in `repository_signed_approvals.signing_key_version` and produce `payload_sha256` and `signature_b64` over the canonical UTF-8 JSON object in this order: `project_id`, `repo_url`, `branch`, `commit_sha`, `expires_at`, `nonce`.

Optional WebAuthn requires `WEBAUTHN_RP_ID` and `WEBAUTHN_ORIGIN`, plus an enrolled credential with an ES256 or RS256 public JWK in `owner_mfa_credentials`. Assertions are checked against the one-time D1 challenge, origin, RP ID hash, UP/UV flags, signature and authenticator counter. No text/sample proof is accepted.

## D1 migration and owner trust policy

Staging D1 currently reports schema version 31. Its live schema has the signed-approval nonce, owner MFA credentials, step-up session records and append-only audit log, but the live database is missing `global_kill_state` and `owner_step_up_challenges`. Migration `0032_p0_runtime_schema_compatibility_and_kill_state.sql` remains a separate live Staging operation and has not been applied as part of this source-code change. Do not apply migrations or deploy to Production as part of this branch-only task.

Migration 31 seeds owner and personal `auth_trust_policies` rows with their exact issuer/audience. Migration 32 removes HS256 from trust allowlists while preserving supported asymmetric algorithms EdDSA, RS256, and ES256. The Staging issuer selects ES256 only. JWT authentication fails closed until each surface has a matching private signing JWK and public JWKS configured. User and owner sessions remain isolated by issuer, audience, tenant, session ID, and surface-specific key set.

## Kill switch behavior

Activation writes the D1 singleton `global_kill_state` before changing queue state, mirrors `global_kill_switch=1` to the optional `GLOBAL_STATE` KV binding when configured, enables the tenant runtime stop, cancels queued/scheduled/running jobs and tasks, cancels manager assignments, and writes an `audit_logs` record. The scheduled Worker refuses to recover or claim work while the global state is active.

Release requires an owner JWT, a fresh server-verified TOTP/WebAuthn step-up, and the exact confirmation `RELEASE GLOBAL KILL SWITCH`. Release does not resume cancelled work or clear tenant runtime stops. Billing remains locked.

## Verification

CI must run repository type checks, Vitest, Worker syntax checks, and the staging Worker issuer tests. The P0 Vitest suite covers asymmetric JWT signatures, HS256 rejection, unknown/duplicate key IDs, missing or malformed JWKS, issuer/audience mismatch, session binding, and owner/user surface isolation, in addition to security, replay, billing-lock, kill-switch, and triple-key isolation contracts. SQLite migration tests cover D1 schema compatibility, nonce uniqueness, trust policy normalization, MFA state and audit persistence.

## Live activation remains separate

This branch-only change does not deploy the Worker, apply migrations to Staging or Production, create a KV namespace, configure Worker secrets/bindings, enable owner trust policy rows, enroll owner credentials, or change Production. Those are live-account actions and must be completed and smoke-tested in Staging before any production promotion.
