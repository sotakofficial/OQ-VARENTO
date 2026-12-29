# PR #163 follow-up — capability, security and acceptance status

**Scope:** additive status and acceptance record for the v3 drawer surfaces. This document is not evidence that a provider, external account, or production capability is connected.

## Status vocabulary
- **مفعّل:** live implementation is connected and passed a named acceptance check.
- **قيد الربط:** code/interface exists but the real provider, credential, account, or end-to-end verification is missing.
- **HITL:** an exact human approval is required before the action; this does not mean the external integration is connected.
- **HOLD:** blocked; do not dispatch, imply availability, or bypass the named prerequisite.

A CI pass validates only the checks that ran. Skipped smoke tests are not deployment evidence.

## Employee matrix — EMP-001 through EMP-023

The 23-person registry remains authoritative. All 23 employees have open preparatory work on demand across research, analysis, marketing, sales preparation, channels, partnerships, and offer preparation, inside or outside the project. This is not a grant of external account access or external execution. Routine work does not require owner approval. Employees have no direct internal-system tools and must route internal project work through the executive AI CEO.

| ID | Existing role | Status presented in owner UI | Operational boundary |
|---|---|---|---|
| EMP-001 | Strategy Lead | HITL · Sandbox | Strategy drafts only; no external execution |
| EMP-002 | Trend and Research Analyst | HITL · Sandbox | Research drafts; source evidence required |
| EMP-003 | Content Planner | HITL · Sandbox | Calendar and brief drafts |
| EMP-004 | Scriptwriter and Story Editor | HITL · Sandbox | Script/caption drafts |
| EMP-005 | Creative Producer | HITL · Sandbox | Creative briefs and shot plans |
| EMP-006 | Video and Audio Editor | HOLD | Rendering/edit execution is not connected |
| EMP-007 | Thumbnail and Design Specialist | HITL · Sandbox | Design briefs; no live asset publishing |
| EMP-008 | SEO and Metadata Specialist | HITL · Sandbox | Metadata drafts; no ranking guarantees |
| EMP-009 | Publishing and Scheduling Operator | HOLD | No verified publishing connector/account grant |
| EMP-010 | Community Manager | HITL · Sandbox | Reply/moderation drafts only |
| EMP-011 | Analytics and Growth Analyst | HITL · Sandbox | No live analytics claim without connected data |
| EMP-012 | Safety, Copyright and Policy Reviewer | قيد الربط · Staging | Review path requires evidence-backed integration |
| EMP-013 | Monetization and Partnerships Analyst | HOLD | No monetization provider or financial action authority |
| EMP-014 | Repurposing and Localization Specialist | HITL · Sandbox | Adaptation drafts only |
| EMP-015 | Channel QA Auditor | قيد الربط · Staging | Independent QA integration not yet verified |
| EMP-016 | Software Engineering Specialist | HOLD | Repository executor remains separately gated |
| EMP-017 | Quality Assurance Engineer | قيد الربط · Staging | Test execution status is not a live employee runtime |
| EMP-018 | Data Engineering Specialist | HOLD | No production data-plane grant |
| EMP-019 | Finance Operations Specialist | HOLD | No wallet, payment, or money-movement authority |
| EMP-020 | Operations Specialist | HITL · Sandbox | Operational plans only |
| EMP-021 | Research Specialist | HITL · Sandbox | Cross-domain research drafts only |
| EMP-022 | Trend Intelligence Specialist | HITL · Sandbox | Trend intelligence needs verified fresh sources |
| EMP-023 | Autonomous Security and Vulnerability Patcher | قيد الربط · Staging | No direct tools; CEO-mediated preparation only; cannot approve, merge, deploy, or read secrets |

**Count:** 19 SANDBOX_MOCK and 4 BETA_STAGING. Registry availability does not mean 23 production runtimes are live; external tools remain deny-by-default and unverified integrations remain HOLD.

## Independent protection roles

These five roles are additive. They do not replace EMP-023 or any of EMP-001–EMP-023. Their status records grant no tools or production permissions.

| ID | Role | Status | Boundary |
|---|---|---|---|
| SEC-DLP-001 | DLP & Secrets Guard | قيد الربط | Detection/policy work only; no access to secret values |
| SEC-COMPLIANCE-001 | Compliance & Config Auditor | قيد الربط | Audit/reporting only; evidence source still required |
| SEC-REDTEAM-001 | Red Team | HITL | Isolated Eval Sandbox only; no production testing |
| SEC-ESCALATION-001 | Escalation & Kill-Switch Officer | HOLD | May not independently execute Kill Switch or bypass Step-up/Gate 5 |
| SEC-HONEYPOT-001 | Honeypot Telemetry | HOLD | No isolated telemetry source is verified |

## Owner entitlement
- Owner access continues to depend on the existing server-issued owner Bearer JWT and owner authentication boundary; privileged controls continue to require the existing server-verified Step-up flow.
- No client-side email comparison, local subscription flag, or hardcoded free-entitlement bypass is introduced.
- The owner UI does not apply the ordinary user's free-tier watermark.
- **Full owner free entitlement remains HOLD** until the server has an explicit, auditable owner-entitlement decision tied to a verified owner membership and the executive confirmation requirement. No approved owner email value or dedicated entitlement contract is assumed here.
- Ordinary users remain subject to server-verified paid entitlements for watermark removal. A client-side toggle must never unlock it.

## Safe Link and OAuth contract

The current PR does not establish a real OAuth provider connection. Until the server-side flow is implemented and tested, OAuth/account linking is HOLD.

1. Accept only HTTPS authorization URLs whose exact hostname and permitted path are in a versioned provider allowlist. Reject user-info credentials, IP literals, non-default ports, unapproved redirects, lookalike/punycode hosts, and non-HTTPS schemes.
2. Open the authorization page in the system browser / external browser surface. Never embed OAuth or account login pages in an iframe or WebView.
3. Generate OAuth state and PKCE verifier server-side; bind state to the authenticated tenant, user, provider, requested scopes, expiry, and one-time use. Validate callback origin, state, issuer, audience, redirect URI, and scopes server-side.
4. Display provider, account, scopes, requested action, and data access before consent. Require HITL for account creation/linking, profile changes, group joins, and content sharing.
5. Write a redacted append-only audit event for request, approval/rejection, callback validation, connection, revocation, and failure. Never store passwords, OTPs, recovery codes, tokens, cookies, or raw authorization codes in chat or audit payloads.
6. Do not claim account creation, connection, group membership, or publication until a provider response and read-back prove the result.

## HITL workflows

| Workflow | Required stages | Current status |
|---|---|---|
| Create a platform account using the user's email | Explicit consent → provider allowlist check → external official registration page → user completes password/OTP/CAPTCHA directly with provider → verified callback/read-back → audit | HOLD; provider adapters and verified callback are not connected |
| Create/link official owner email | Owner selects approved domain/provider → ownership/domain verification → OAuth or provider-admin authorization → mailbox read-back → audit | HOLD; approved provider/domain and email credentials are not established |
| Prepare profile (name, avatar, cover) | Draft preview → rights/consent check → exact account and fields → owner/user HITL → provider write → read-back → audit | HOLD for external writes; local draft only |
| Join groups | Exact group identity and URL → platform policy and account-scope check → user/owner HITL → official provider action → membership read-back → audit | HOLD; no verified group connector |
| Share channel content | Exact channel/account, destination, content, disclosure, rights, timing → QA → owner HITL → authorized publish → provider receipt/read-back → audit | HOLD; no verified publishing connector |

Passwords and one-time codes must be entered only on the official provider page, never collected by OQ VARENTO chat.

## Channel training packs

Training content may be evaluated in Sandbox; it does not grant publishing or monetization authority.
- **Reach and discovery:** audience intent, topic demand, trend freshness, packaging, cross-platform discovery, source quality.
- **Retention:** opening hook, expectation match, story progression, pacing, payoff, watch-time/retention evidence and experiment design.
- **Script and caption:** audience-specific hook, accurate claims, narrative, CTA, readable captions, Egyptian Arabic/English localization.
- **Hashtags and metadata:** platform-specific search intent, relevant hashtags, title/description/tag quality; no fabricated “trending” claims without fresh evidence.
- **Scheduling:** cadence, timezone, platform format, calendar conflicts, manual handoff when publishing API is unavailable.
- **Eligibility and monetization readiness:** channel policy checklist, originality/rights/disclosure review, public metrics and eligibility evidence, risk register. Never promise acceptance, approval, or accelerated monetization.

Every training pack requires examples, a fixed evaluation set, pass/fail rubric, source provenance, independent Channel QA Auditor review, and a sandbox-only evaluation record before activation.

## Tone, mood and voice
- Default conversation style: natural, polished Egyptian Arabic; preserve the user's language when they choose another language.
- Ordinary contexts may use light respectful humor and restrained, context-appropriate emoji.
- Security and denial states (401, 403, HOLD, Kill Switch, failed Step-up) must use concise, firm language without jokes or emoji and must not expose security internals.
- **Mood sensing is not yet a verified classifier.** Tone adaptation based on explicit conversational context is a prompt-level behavior, not a measured mood-detection feature; do not claim automated mood sensing until an evaluated implementation exists.
- The existing configurable voice-provider interface and browser speech fallback remain capability-gated. No dedicated Egyptian voice provider is claimed as connected. ar-EG is a language hint; actual voice availability and quality depend on the device/provider.
- True full-duplex LIVE remains unavailable unless a provider supplies and passes streaming input/output, interruption, reconnect, and device tests.

## Browser and PWA acceptance matrix

| Environment | Required checks | Status |
|---|---|---|
| Chrome / Chromium Android and desktop | drawer toggle/close-on-navigation, safe external open, mic permission, TTS cancellation, RTL/LTR, theme, keyboard/accessibility | Code/CI checks only; browser E2E not yet evidenced |
| Safari macOS | drawer and navigation, external link handoff, speech feature detection/fallback, theme/direction, keyboard/accessibility | HOLD pending real Safari run |
| Safari iOS / installed PWA | standalone display, external OAuth handoff, return-to-app state, mic permission, speech fallback, viewport/safe-area, session restoration | HOLD pending real iOS/PWA run |
| Android installed PWA / WebView | install/standalone mode, permission prompts, return from external browser, speech fallback, session restoration | HOLD pending device run |

A successful TypeScript/Vitest/Worker CI run does not satisfy these browser/device checks.

## Non-regression constraints

No change in this follow-up authorizes modifications to PR #142, PR #159, billing, migrations 0032–0033, wrangler.production.toml, or .github/workflows/ci.yml, or Worker changes belonging to PR #162. Do not weaken Bearer JWT, owner/user session separation, tenant isolation, Tenant HOLD, Gate 5, Step-up, Kill Switch, or append-only audit controls. No merge or deployment is part of this PR work.

## Additive executive operating and disclosure update — 2026-12-29

This section is additive to the preceding matrix; it does not claim that external providers or production runtimes are connected.

### Preparatory work ceiling
- EMP-001 through EMP-023 are visible to the preparation workflow; the six previously LOCKED employee entries are now SANDBOX_MOCK for preparation visibility only.
- Employee default routine quotas are represented as null (no daily task, parallelism, runtime, or token ceiling).
- Preparatory research, planning, drafting, sales/marketing proposals, A/B experiment design, team coordination plans, channel preparation, and partnership proposal drafting may continue without routine owner pauses.
- This is not a tool grant: the existing least-privilege tool allowlist remains unchanged, and EMP-023 remains restricted to its existing security capabilities.
- Owner approval remains the final decision for direct financial action, production publication, and legally binding contracts. No employee may grant itself tools or execute those actions.

### Owner-only disclosure boundary
- Added a central disclosure policy requiring verified Bearer JWT, strict tenant match, and fresh server-verified owner Step-up for privileged owner disclosure surfaces.
- Non-owner user chat requests that explicitly seek secrets or contain recognized credential/token/private-key patterns are denied with 403/HOLD and an append-only audit event. Audit details contain reason codes only; the attempted value is not recorded.
- Non-owner JSON responses are passed through sensitive-value and sensitive-field redaction before return.
- Owner audit-log retrieval now requires fresh Step-up and records a redacted rejection event on failure.
- Protection roles remain unable to read, emit, or grant secret disclosure. TTS secret forwarding and public-log secret values are disabled by policy.
- **Important limitation:** pattern-based DLP is defense-in-depth, not a proof that every arbitrary or unknown secret format is detectable. No TTS provider or external secret-vault integration is asserted as connected.

### Integration status remains unchanged
- TTS provider: UNAVAILABLE.
- External OAuth/references: UNAVAILABLE pending verified adapters and end-to-end evidence.
- Automatic publication: HOLD.
- Live monetization activation and direct payouts: HOLD pending provider verification and owner approval.
- No external integration is upgraded to PASS by policy metadata or unit tests alone.


### Legacy web/user route coverage and retained infrastructure guards
- The legacy owner-web assistant read/write routes now require the same fresh owner Step-up session and append a redacted rejection event when Step-up is absent. Until the web session completes the shared Step-up flow, the legacy assistant correctly returns 403/HOLD rather than disclosing owner conversation data.
- The legacy non-owner user chat route now denies recognized secret-disclosure requests with 403/HOLD, appends a reason-only audit event, redacts recognized secret formats from assistant replies and saved conversation history, and does not put request values or caller-supplied identifiers in the DLP audit event.
- The P0 /api/v1/user route applies the same request denial and response redaction. The owner CEO route and owner audit-log route continue to require server-verified fresh Step-up and strict tenant binding.
- The existing global AI-neuron budget and the D1 max_parallel_agents infrastructure ceiling remain unchanged. They are compute/resource safeguards, not employee daily task quotas; the durable scheduler continues queued work within its configured concurrency. Removing the shared compute budget or changing the D1 concurrency constraint would require a separately reviewed cost/capacity decision and schema migration, so neither is silently bypassed here.
- No claim is made that 23 production employee runtimes are active. All 23 registry entries are open for preparatory work; execution tools, provider access, production publication, financial movement, and legally binding commitments remain separately gated.


### Clarification — approval scope is high-impact only
The earlier employee matrix's generic owner-approval wording is superseded for preparatory work. In the registry, all 23 employees now have requiresOwnerApproval=false for routine preparation and carry an explicit ownerApprovalRequiredFor list limited to direct financial action, production publication, and legally binding contracts. The owner remains the final approver for those three classes; drafts, analysis, planning, experiment design, channel preparation, and proposals do not wait for those approvals.


## Executive authority and operating capacity (additive update)

- The executive AI CEO is the sole operational executor authorized by this policy to develop the project architecture and coordinate internal project access. All 23 employees are CEO-mediated and receive no direct internal-system tool grants or credentials.
- The owner remains the final approval authority for exactly these high-impact actions: direct financial action, production publication/deployment, and legally binding contracts. Preparatory research, analysis, drafts, marketing/sales preparation, channel planning, partnership research, and offer preparation do not need routine owner approval.
- The 23 employees may prepare work across project and non-project domains on demand. External account actions, purchases, payouts, messages, channel publication, and binding commitments remain unavailable unless a verified connector and its approval gates are implemented.
- Database parallelism remains constrained by migration 0020 to 1–20. Changing that limit requires a separate migration; this PR does not alter migrations.
- The shared testing AI budget remains capped at **8,000 neurons/day**. It is a shared resource/cost guard, not an employee task quota. No unbounded AI spend is enabled.

## Owner-only disclosure and DLP limits

- Non-owner disclosure attempts are denied with 403/HOLD and an append-only audit event that records the decision/reason only, not the secret value. Owner routes continue to require the verified owner identity, strict tenant scope, and fresh Step-up before privileged access.
- Detection now checks known secret patterns in normal text, normalized/fragmented text, and candidate Base64-decoded text. Non-owner output containing a detected encoded secret is replaced with a generic redaction marker. User chat modalities remain text-only; no TTS secret-forwarding path is enabled.
- **No regex, Base64 decoder, or output sanitizer can provide an absolute guarantee against every unknown secret, arbitrary encoding, steganographic payload, or semantic inference.** The defensible guarantee is architectural: secret values must not be injected into non-owner prompts, logs, employee context, or TTS/provider payloads in the first place. Any future secret-bearing source or TTS integration remains HOLD until source-level access control, taint/data-classification enforcement, egress controls, and adversarial acceptance tests are in place.
- TTS, Quran/Hadith reference providers, OAuth integrations, automated production publishing/deployment, and direct monetization remain **HOLD/UNAVAILABLE** until provider wiring and end-to-end evidence exist.
- The previously cited CI Run #52438312507 is **FAILURE**: Vitest Step 10 succeeded, but the isolated core-api bootstrap failed to compile `cloudflare/worker-staging.js:1171`; consequently Worker Runtime Step 22 was **SKIPPED**. The malformed error response was corrected in this PR. A subsequent run on the final HEAD is required before declaring CI PASS.


### EMP-023 security patcher — executive mediation

The sandbox security patcher no longer grants EMP-023 direct security tools. It requires an injected executive authorization gate before scanning/testing/branch preparation and routes a successful sandbox result to executive review, not routine owner approval. Owner approval remains reserved for the three high-impact categories above; production deployment is not requested by the patcher.


## Stateless executive dispatch, deputies and local studio (additive)

- The CEO orchestration layer is defined as stateless request routing. It does not retain shared conversational/session state between requests. A durable DispatchStore contract owns tenant-scoped queue depth, idempotency reservations, slot reservations, circuit state and daily neuron reservations. A concrete D1/DO-backed production store and runtime binding are still required before this becomes an active queue service.
- Dispatch requests require verified tenant and actor scope, an idempotency key, a per-tenant bounded queue and backpressure. The policy rejects parallelism outside 1–20 (migration 0020) and reserves within the shared 8,000-neuron/day test budget before enqueue.
- Circuit breaker state is tenant-scoped. Integration failure degrades only the affected adapter; it does not block local draft preparation.
- The 23 employees are assigned to six departments: production/content, sales/marketing, projects/channels, partnerships, research/analysis, and quality/governance. All remain CEO-mediated with no direct internal tools or credentials.
- Four optional role templates were added for legal/compliance review, customer-support operations, channel/partnership outreach, and security/privacy engineering. They are templates only (SANDBOX_MOCK/HOLD), not live employee runtimes.
- Local adapters save tenant/project-scoped drafts and previews for channels, partnerships, offers, design and PWA preparation. They do not publish, send external messages, spend money or establish OAuth connections.
- The Local Vault Bridge is a fail-closed service contract: it requires a verified owner Bearer JWT context, fresh Step-up and exact tenant match, rejects TTS, employee-context and encoded/fragmented transport requests, and writes append-only audit metadata with a hashed reference only. No vault provider or actual secret-store binding is connected by this change; therefore secret retrieval remains HOLD until an encrypted local provider and a verified owner UI delivery channel are integrated and tested.
- A regex/Base64 scanner is not an absolute guarantee against unknown encodings. The bridge therefore avoids giving secrets to employees and does not treat sanitization as the primary security boundary.

## Current CI evidence on the previous HEAD

Run **#52441889020** was associated with commit `18c61649077425c955b0de6e9e834b135da77916`. Vitest passed **138/138**; mobile-user and mobile-admin jobs passed. Worker Runtime Step 22 **FAILED** with 4 runtime test failures: viewer memory write was not denied (HTTP 201 instead of 403), and three owner-assistant tests were blocked because their fixture did not provide the required owner Step-up session. This PR now adds the missing viewer guard and corrects the Step-up test fixture. A new run on the updated HEAD is required; no PASS is claimed.
