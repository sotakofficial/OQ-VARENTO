# P0 runtime secret provisioning

The P0 API fails closed until the following Cloudflare Worker secrets are provisioned.
Do not commit secret values to Git, Wrangler `[vars]`, CI logs, or application bundles.

## Required secrets

Provision separate random values for staging and production:

- `USER_JWT_HS256_SECRET` — at least 32 random bytes; signs user-realm access JWTs.
- `OWNER_JWT_HS256_SECRET` — at least 32 random bytes; signs owner-realm access JWTs.
- `TOTP_ENCRYPTION_KEY` — exactly 32 random bytes, base64url encoded; encrypts owner TOTP seeds with AES-256-GCM.
- `APPROVAL_HMAC_SECRET` — at least 32 random bytes; HMAC-SHA256 key shared with the trusted approval-signing process.

The non-secret key identifier is configured as `APPROVAL_HMAC_KEY_VERSION=v1` in the environment-specific Wrangler files. A signed approval is accepted only when its `signing_key_version` matches this value.

## Provisioning commands

Generate each value in a trusted local shell and enter it at the Wrangler prompt. Use independent values for staging and production.

```sh
openssl rand -hex 32
openssl rand -hex 32
openssl rand -base64 32 | tr '+/' '-_' | tr -d '='
openssl rand -hex 32
```

Staging:

```sh
npx wrangler secret put USER_JWT_HS256_SECRET --config wrangler.staging.toml
npx wrangler secret put OWNER_JWT_HS256_SECRET --config wrangler.staging.toml
npx wrangler secret put TOTP_ENCRYPTION_KEY --config wrangler.staging.toml
npx wrangler secret put APPROVAL_HMAC_SECRET --config wrangler.staging.toml
```

Production:

```sh
npx wrangler secret put USER_JWT_HS256_SECRET --config wrangler.production.toml
npx wrangler secret put OWNER_JWT_HS256_SECRET --config wrangler.production.toml
npx wrangler secret put TOTP_ENCRYPTION_KEY --config wrangler.production.toml
npx wrangler secret put APPROVAL_HMAC_SECRET --config wrangler.production.toml
```

The approval-signing service must use the same environment-specific `APPROVAL_HMAC_SECRET` and key version. Never reuse the staging HMAC key in production. The JWT and HMAC secrets generated with `openssl rand -hex 32` are used as their literal UTF-8 hex strings; do not hex-decode them before signing or verification.

## Signed approval canonical payload

The signer and Worker must use the same compact UTF-8 JSON serialization, with these fields in this exact order and no additional fields:

```json
{"project_id":"...","repo_url":"https://github.com/owner/repository","branch":"...","commit_sha":"<40 hexadecimal characters>","expires_at":"<exact ISO timestamp stored in D1>"}
```

- `signature_b64` is the standard Base64 encoding of the 32-byte HMAC-SHA256 signature over those exact UTF-8 bytes.
- `payload_sha256` is the lowercase hexadecimal SHA-256 digest of the same bytes.
- `nonce` is a separate one-use replay token stored in D1 and compared with the decision request; `used_at` and `consumed_at` are atomically set on consumption.
- Do not normalize the repository URL, branch, commit SHA, or expiry timestamp after signing.


## Rotation constraints

- Rotating either JWT secret invalidates access tokens signed by the previous key; users must authenticate again.
- Rotating the TOTP encryption key without re-encrypting every stored TOTP seed will make those seeds unrecoverable. Do not rotate it until a versioned re-encryption migration is deployed.
- Rotating the approval HMAC key requires pending approvals to be re-signed with the new key version. Existing signatures are rejected when their version does not match.
- Keep the global kill-switch KV binding and D1 migration 0032 deployed before enabling task/tool dispatch.
