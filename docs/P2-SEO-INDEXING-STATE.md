# OQ VARENTO — User-site indexing readiness report

- **Review baseline:** `main@01f7a48b94642492338a46da5c68ebae87fd9036`
- **Review mode:** repository-source inspection only; no live requests, D1 access, deployment, or Google API calls
- **Target:** public user-facing website only
- **Status:** `HOLD / NOT LIVE-VERIFIED`

## Executive finding

The repository already contains a host-gated SEO Worker route and SEO metadata helpers. They are source-level safeguards, not proof of live crawler behavior. The only safe static sitemap committed by this change is limited to the public homepage and plans page. The Worker route remains the runtime authority for its dynamically generated sitemap and robots response when an approved deployment exists.

No indexing, crawl, Search Console ownership, ranking, or live response is claimed.

## Repository inspection

### 1. robots.txt

- No standalone root `robots.txt` was found in the inspected baseline source search.
- `cloudflare/src/routes/seo-routes.ts` dynamically handles `/robots.txt`.
- `cloudflare/src/seo/indexing-policy.ts` approves only the exact hostname `oqvarento.eu.org` (and rejects Host-header mismatch).
- On the approved host, the generated policy disallows `/admin`, `/owner`, `/api/`, and `/app`, and advertises the canonical sitemap URL.
- On every unapproved host, the route returns `Disallow: /` with `X-Robots-Tag: noindex, nofollow, noarchive`.
- The approved-host route currently has a redundant `Disallow: /app` insertion in its string replacement path. It does not add any private URL to the sitemap, but should be cleaned up in a future, separately authorized code change.

### 2. Sitemap

- No standalone `public/sitemap.xml` existed at the review baseline.
- The Worker dynamically builds `/sitemap.xml` from published, public, indexable `public_seo_pages` rows, after filtering paths. Its safe fallback contains only `/` and `/plans`.
- The path filter rejects administrative/authentication/private segments including `admin`, `owner`, `api`, `app`, `login`, `register`, `verify-email`, `settings`, and `billing`. It permits only `/`, `/plans`, and vetted `/public/*` paths.
- The static sitemap added by this branch contains only `https://oqvarento.eu.org/` and `https://oqvarento.eu.org/plans`. It contains no admin, owner, app, API, login, or other private paths.
- The Worker route intercepts `/sitemap.xml` before the remaining Worker page handling. Therefore the static file is a repository/asset fallback artifact; the deployed Worker response may remain dynamically generated.

### 3. Canonical and meta robots

- `packages/seo-engine/src/indexing-manager.ts` generates same-origin canonical URLs and `meta name="robots"` values based on the page's `noIndex` flag and site indexing configuration.
- `cloudflare/src/templates/public-html.ts` replaces conflicting title, canonical, description, robots, OpenGraph, and JSON-LD tags before inserting the generated public-page metadata.
- The database-backed `/public/*` page handler applies canonical and public SEO metadata only after exact-host, GET, path, and published-public-indexable checks pass.
- The checked-in tests assert canonical metadata for the public page and assert that private paths are excluded from the generated sitemap.
- No blanket meta-robots or response-header rule for every owner/admin response was established by this source inspection.

### 4. X-Robots-Tag

- The SEO route explicitly returns `noindex, nofollow, noarchive` for unapproved-host robots/sitemap responses.
- The published public-page handler returns `index, follow` only for an approved, eligible public page and `noindex, nofollow, noarchive` for its denial/not-found paths.
- A repository-wide source search did not establish a global `X-Robots-Tag: noindex, nofollow, noarchive` header on every owner/admin/private response.
- **Important limitation:** `robots.txt Disallow` is crawl control, not a substitute for a page-level `noindex` directive. A crawler may retain a blocked URL without seeing its page-level directive. Full private-route de-indexing is therefore not proven by this branch. Before any future live indexing, a separately reviewed code change must apply and test noindex response headers (and, where applicable, meta robots) to every private/control-center route without weakening authentication.

### 5. Redirects and host policy

- The inspected Worker source contains owner-session redirects to `/owner` for unauthenticated owner paths and a setup redirect back to `/owner` when an owner is already initialized.
- The indexing policy rejects host-header mismatch and does not treat an unapproved hostname as canonical.
- This review did not establish a live HTTP-to-HTTPS or alternate-host redirect at the deployed edge. Do not infer one from the canonical tag or the exact-host allowlist.
- Live redirect chains, DNS, TLS, cache behavior, and actual response headers remain unverified while deployment is held.

## Administrative exclusion matrix

| Surface/path family | Sitemap | robots policy | noindex evidence |
| --- | --- | --- | --- |
| Public homepage `/` | Included | Allowed on approved host | Live response not verified |
| Public plans `/plans` | Included | Allowed on approved host | Live response not verified |
| Owner/control center `/owner` | Excluded | Disallowed | No global private-route header proven |
| Admin routes `/admin` | Excluded | Disallowed | No global private-route header proven |
| User app `/app` | Excluded | Disallowed | Private-route response not globally proven |
| API `/api/` | Excluded | Disallowed | Private-route response not globally proven |
| Login/settings/billing/private paths | Excluded | Denied by path policy where routed | Must remain private; no blanket response proof |

The sitemap and robots policy exclude administrative paths from public discovery, but this report does **not** certify that every private route emits noindex. Keep the indexing release gate closed until that response-level gap is addressed and tested.

## What can be prepared in this branch

- A static, conservative sitemap containing only the public homepage and plans page.
- This source-level readiness report, recording the exact allowlist, private-path exclusions, known gaps, and post-deployment verification requirements.
- No runtime route, Worker, SEO engine, robots handler, canonical generator, authentication, or security policy is changed here.

## What remains unavailable under the current deployment hold

- No live `robots.txt`, `sitemap.xml`, canonical tag, `X-Robots-Tag`, redirect, DNS, or TLS behavior can be certified.
- No crawler fetch, crawl coverage, URL inspection, indexing state, or Search Console ownership is verified.
- No claim is made that Google or another search engine has crawled, indexed, ranked, or will rank any URL.
- No D1-backed public SEO content is queried or changed by this task.

## Google Search Console handoff — after deployment HOLD is explicitly lifted

1. Verify ownership of the exact property `https://oqvarento.eu.org/` in Google Search Console.
2. Confirm the deployed site's public homepage and plans page are reachable over HTTPS.
3. Fetch and inspect the deployed `/robots.txt` and `/sitemap.xml`; confirm private routes are excluded and the private-route noindex gap has been closed with response-level tests.
4. Submit `https://oqvarento.eu.org/sitemap.xml` in the property's Sitemaps report.
5. Use URL Inspection for eligible public URLs and monitor coverage/errors. Submission is a discovery signal, not a guarantee of crawling, indexing, or ranking.

## Baseline and safety invariants

- `main` remains at the reviewed baseline; this branch is separate.
- PR #168 remains Open · Draft and is not changed.
- PR #169 is not changed by this SEO branch.
- Local Vault Bridge remains `DENY_403_HOLD`.
- The 46 tools remain `HOLD / REFERENCE_ONLY / DISABLED`.
- Billing, deployment, and external integrations remain `HOLD / UNAVAILABLE`.
- No D1 access/write, migration, CI/workflow, Wrangler, or runtime security configuration is changed.
- No deployment, Search Console connection, indexing request, or live crawl is performed.
