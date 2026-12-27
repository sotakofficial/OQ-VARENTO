# OQ VARENTO — P2 SEO and indexing state

## Feature states

| Feature | State | Boundary |
| --- | --- | --- |
| Host-based indexing policy | BETA_STAGING | Only the exact host oqvarento.eu.org is eligible. |
| robots.txt | BETA_STAGING | Public host disallows private routes; every other host disallows all. |
| sitemap.xml | BETA_STAGING | D1-published public pages only; safe fallback is / and /plans. |
| Canonical and OpenGraph | BETA_STAGING | Generated only for approved public marketing pages. |
| Organization and SoftwareApplication JSON-LD | BETA_STAGING | Embedded in approved marketing HTML. |
| Google Search Console adapter | SANDBOX_MOCK by default | No Google API request occurs without explicit live configuration. |
| Google Indexing API adapter | BETA_STAGING | Not enabled by default and not a substitute for sitemap submission. |
| Paid SEO integrations | LOCKED | Billing Kill-Lock remains enabled; no paid fallback. |

## Required invariants

- BILLING_KILL_LOCK remains true by default.
- ALLOW_PAID_FALLBACK remains false by default.
- User and owner routes remain separate.
- workers.dev and every unapproved host receive noindex, nofollow, noarchive.
- /admin, /owner, /api, /app and authentication/private paths are never added to the public sitemap.
- No Google indexing request is sent by the mock adapters.

## Live verification boundary

DNS, TLS, Cloudflare custom-domain routing, deployed Worker behavior, Lighthouse, and Google Search Console must be checked after the prerequisite P0/P1 merges and an approved deployment. A successful CI run does not prove that Google indexed a URL.
