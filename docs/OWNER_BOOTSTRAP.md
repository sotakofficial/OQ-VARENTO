# Production owner bootstrap

The production database intentionally has no owner account yet. Do not copy staging password hashes or session cookies into production.

## One-time setup

1. Open the [production bootstrap helper](https://oq-varento-core.sotakofficial1.workers.dev/owner/bootstrap-helper).
2. Tap **توليد رمز آمن**. The helper uses browser Web Crypto locally; it does not send the token to a server.
3. Copy the SQL statement shown by the helper.
4. Open the Cloudflare dashboard and select D1 database `oq-varento-core` → Console. Run the SQL statement once. It stores only the SHA-256 hash and a 30-minute expiry.
5. Keep the generated token in your browser clipboard or password manager; do not paste it into ChatGPT or GitHub.
6. Open the [production owner setup page](https://oq-varento-core.sotakofficial1.workers.dev/owner/setup).
7. Enter the token, owner display name, email, and a new password of at least 12 characters.
8. After setup succeeds, sign in at the [owner dashboard](https://oq-varento-core.sotakofficial1.workers.dev/owner).

## Security properties

- The token is generated in the browser with `crypto.getRandomValues`.
- Only its SHA-256 hash is stored in D1.
- The token expires after 30 minutes and is single-use.
- The Worker refuses bootstrap once an owner membership exists.
- Passwords are PBKDF2-hashed by the Worker and are never sent to ChatGPT.
- The helper page is public but only generates local values; it cannot create a token in D1 or initialize an account by itself.
- Do not paste the token, password, or SQL containing the token hash into a public issue or chat.

## After bootstrap

Verify owner login, logout, password change, and the owner dashboard before enabling any further production features.
