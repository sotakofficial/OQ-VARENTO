# OQ VARENTO — P1 Feature State Register

A source file or local container definition does not make an integration live.

| Feature | State | Boundary |
|---|---|---|
| User mobile presentation | SANDBOX_MOCK | Local app shell and local-only presentation. |
| Owner mobile presentation | SANDBOX_MOCK | Sensitive actions remain server-gated. |
| Mobile PNG assets | BETA_STAGING | Deterministic generator; verify Expo builds before release. |
| Docker Compose topology | SANDBOX_MOCK | Local containers only; no production data connection. |
| PostgreSQL/pgvector, Redis, Qdrant | SANDBOX_MOCK | Local state only. |
| Core API container | BETA_STAGING | Local Wrangler Worker and local D1 migrations. |
| AI workforce engine | SANDBOX_MOCK | Existing workforce engine defaults to mock execution. |
| Video worker | BETA_STAGING | Local media processing in a tenant-scoped media volume. |
| Channel audit worker | BETA_STAGING | HTTPS only, public IP validation, redirects rejected, optional hostname allowlist. |
| User auth realm | BETA_STAGING | Issuer oq-user-auth, audience oq-user-apps. |
| Owner auth realm | LOCKED | Issuer oq-owner-auth, audience oq-owner-apps; MFA and approvals remain required. |
| Paid billing and paid fallback | LOCKED | BILLING_KILL_LOCK=true; ALLOW_PAID_FALLBACK=false. |
| Global emergency stop | SANDBOX_MOCK | Local default false; live control remains behind P0 server gates. |
| EMP-023 patch preparation | BETA_STAGING | Isolated branch, before/after tests, approval request; no automatic merge/deploy. |
| Production deployment | LOCKED | P1 never deploys production. |

## Release invariants
- Billing Kill-Lock remains enabled by default in every service.
- Paid fallback remains disabled; no silent provider or model substitution.
- User and owner JWT realms remain distinct.
- No production mutation is initiated by the security patcher.
- Mark a feature LIVE only after authenticated integration tests and operational monitoring prove it.
