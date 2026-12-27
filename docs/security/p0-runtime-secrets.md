# P0 runtime JWT and security secret provisioning

The P0 API fails closed until both authentication surfaces have matching ES256 signing and verification keys. Never commit private JWK values to Git, Wrangler `[vars]`, CI logs, or application bundles.

## JWT key bindings (Staging only)

- `OWNER_JWT_PRIVATE_JWK` — private P-256 JWK used only to sign owner-realm access JWTs.
- `USER_JWT_PRIVATE_JWK` — separate private P-256 JWK used only to sign user-realm access JWTs.
- `OWNER_JWT_PUBLIC_JWKS` — public-only JWKS matching the owner private key.
- `USER_JWT_PUBLIC_JWKS` — separate public-only JWKS matching the user private key.

The private JWK must contain `kty=EC`, `crv=P-256`, `x`, `y`, `d`, and a unique `kid`; set `alg=ES256` and `use=sig`. The corresponding public JWK contains only `kty`, `crv`, `x`, `y`, `kid`, `alg`, `use`, and optionally `key_ops=["verify"]`. Never put `d` or any other private parameter in either public JWKS.

Generate owner and user key pairs independently in a trusted local environment. Keep private JWK files outside the repository with owner-only filesystem permissions. Upload private JWKs as Worker secrets and public JWKS as Worker environment bindings. Do not paste private keys into ChatGPT, GitHub, issue comments, or CI variables.

Example secret binding commands (run only after the matching code is deployed to Staging):
```sh
npx wrangler secret put OWNER_JWT_PRIVATE_JWK --config wrangler.staging.toml
npx wrangler secret put USER_JWT_PRIVATE_JWK --config wrangler.staging.toml
npx wrangler secret put OWNER_JWT_PUBLIC_JWKS --config wrangler.staging.toml
npx wrangler secret put USER_JWT_PUBLIC_JWKS --config wrangler.staging.toml
```
Public JWKS values are not confidential, but storing them as Worker secret bindings avoids committing environment-specific key material to the repository. No Production command is part of this procedure.

## Other required secrets

- `TOTP_ENCRYPTION_KEY` — exactly 32 random bytes, base64url encoded; encrypts owner TOTP seeds with AES-256-GCM.
- `APPROVAL_HMAC_SECRET` — at least 32 random bytes; HMAC-SHA256 key shared with the trusted approval-signing process.

The non-secret key identifier is configured as `APPROVAL_HMAC_KEY_VERSION=v1` in the environment-specific Wrangler files. A signed approval is accepted only when its `signing_key_version` matches this value.

## JWT contract and cutover

- Owner tokens retain `iss=oq-owner-auth` and `aud=oq-owner-apps`.
- User tokens retain `iss=oq-user-auth` and `aud=oq-user-apps`.
- Both surfaces issue ES256 tokens with a `kid`; token lifetime remains 15 minutes.
- Owner and user key pairs and JWKS are separate. Before signing, the issuer verifies that the active private JWK matches exactly one public JWK with the same `kid` and public coordinates.
- There is no HS256 fallback. Existing HS256 bearer tokens are rejected by the PR #155 verifier. Existing secure cookie sessions remain usable; clients obtain a fresh ES256 bearer token by signing in again after the coordinated Staging cutover.

## Key rotation

1. Generate a new independent P-256 key pair for the surface being rotated, with a new never-reused `kid`.
2. Add the new public JWK to that surface's JWKS while retaining the old public JWK.
3. Replace only that surface's private JWK Worker secret with the new private JWK.
4. Verify a newly issued token against the new `kid`, then monitor successful authentication.
5. Retain the old public JWK for at least the maximum token lifetime plus configured trust-policy clock skew; use a 24-hour overlap operationally.
6. Remove the old public JWK only after the overlap and after confirming no old-key tokens remain in use.

Never reuse owner keys for user tokens or Staging keys in Production. If a private key is suspected compromised, remove its public JWK immediately, rotate the private key, and force re-authentication for affected sessions.

## Signed approval canonical payload

The signer and Worker must use the same compact UTF-8 JSON serialization, with these fields in this exact order and no additional fields:

```json
{"project_id":"...","repo_url":"https://github.com/owner/repository","branch":"...","commit_sha":"<40 hexadecimal characters>","expires_at":"<exact ISO timestamp stored in D1>"}
```

- `signature_b64` is the standard Base64 encoding of the 32-byte HMAC-SHA256 signature over those exact UTF-8 bytes.
- `payload_sha256` is the lowercase hexadecimal SHA-256 digest of the same bytes.
- `nonce` is a separate one-use replay token stored in D1 and compared with the decision request; `used_at` and `consumed_at` are atomically set on consumption.
- Do not normalize the repository URL, branch, commit SHA, or expiry timestamp after signing.

## Rotation constraints for other secrets

- Rotating the TOTP encryption key without re-encrypting every stored TOTP seed will make those seeds unrecoverable. Do not rotate it until a versioned re-encryption migration is deployed.
- Rotating the approval HMAC key requires pending approvals to be re-signed with the new key version. Existing signatures are rejected when their version does not match.
- Keep the global kill-switch KV binding and D1 migration 0032 deployed before enabling task/tool dispatch.
