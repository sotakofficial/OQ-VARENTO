# OQ VARENTO — Four-surface delivery and owner control plane

## Delivery surfaces

| Surface | Source | Delivery | State in this PR |
|---|---|---|---|
| User website / PWA | `apps/web-user` | Vite static build in `web-user` container at `/` | Chat-first local experience; production studio mounts on demand |
| User mobile | `apps/mobile-user` | Independent Expo app | Personal video/content brief, schedule and partnership drafts are local Sandbox |
| Owner web dashboard | `apps/web-admin` | Separate Vite static build in `web-admin` container at `/owner/` | Owner login + read-only control-plane panels |
| Owner mobile | `apps/mobile-admin` | Independent Expo app | Owner login, radar, workspace, capabilities, approvals and security sub-screens |

The web images do not build Expo applications. The mobile applications retain independent Expo packages and bundle identifiers. The owner website and owner mobile app share the same server authorization realm, but have separate presentation and session handling.

## Owner control-plane API

`GET /api/v1/owner/control-plane/overview` is a read-only owner route behind `verifyJwtSession` and `enforceCentralPolicy`.

It returns:
- allowlisted audit event metadata only (identifier, event type, resource type/id and timestamp);
- approvals metadata without payloads or signatures;
- execution runs joined across tenant, project and employee agent records;
- manager assignments joined across tenant, project and employee agent records;
- explicit `sourceState=connected`, `sideEffects=false`, and `evidenceSha256State=not_attached`.

The execution queries require the matching `tenant_id`, `project_id`, and `employee_agent_id` relationships. The route does not return `output_json`, raw event details, secrets, stack traces or unredacted failure payloads. It adds no D1 tables and requires no migration.

The web and mobile clients sanitize the response again before display. A client-side view model is not an authorization boundary; the Worker route and D1 predicates remain authoritative.

## Staff & Risk Radar

- Employee definitions come from `packages/agents/src/registry-23.ts` (EMP-001 through EMP-023).
- The five independent protection teams come from `packages/security/src/protection-teams.ts`; they are not counted as employees. The radar also runs a local read-only integrity check for counts, duplicate IDs and EMP-023/protection-actor collisions; any such local finding is labeled local validation, not a server-originated operational alert.
- EMP-023 remains a distinct security employee identity.
- The mobile radar polls the authenticated owner overview every 30 seconds while the screen is active; the web dashboard refreshes on the same interval. This is polling, not push delivery or a guaranteed instant alert.
- Severity and response suggestions are advisory. No automatic pause, isolation, escalation, approval or Kill Switch action is performed.
- The current audit endpoint does not attach Honeypot SHA-256 evidence; the UI reports this as not attached rather than inventing an evidence state.

## Workspace Execution Stage

Only server-returned assignments and runs with a complete, consistent tenant/project/employee-agent join are shown. The Worker marks each returned record `scope_verified=true` only after the join; the client rejects records without that marker or any missing identifier. The UI displays safe metadata and collapsed public execution summaries. It does not display stack traces, raw output payloads or internal reasoning.

A new task or employee is not created or executed from this screen. The current plan composer remains a proposal-only/Sandbox surface.

## Capability and tool registry

`packages/agents/src/platform-capability-registry.ts` declares extension points for:
- code development and tests;
- browser read/write;
- brand design;
- campaigns and partnerships/CRM;
- commerce catalog;
- video composition and scheduling;
- external publishing, purchases and payouts.

No live adapters are attached in this delivery. The proposal-only owner command router ranks employee candidates dynamically from the canonical registry by command intent; it keeps EMP-023 separate and adds the five protection actors only for security-related proposals. Every proposed assignment remains unbound until the server validates the full tenant/project/employee-agent tuple. Proposal creation changes no grants. All financial and external publishing/write capabilities remain locked. Execution requires a connected adapter, explicit owner approval and independent 4-Eyes approval where configured. The registry is a policy declaration, not evidence of provider connectivity.

## Sandbox versus connected

### Connected only after successful server authentication
- owner login using the existing server login route;
- read-only owner control-plane overview;
- read-only approvals list, security scan and Kill Switch state where the Worker and D1 bindings are available;
- 30-second refresh of owner audit and workspace metadata.

### Sandbox or contract-only
- personal chat responses in the user web/mobile apps;
- video scripts, Hooks, Arabic voiceover text, Safe Zone guidance, schedule drafts and partnership notes;
- LiveVoiceOrb interaction and audio playback/recognition (no live voice provider);
- tool and capability proposals;
- local plan preparation and employee trial previews;
- video rendering, external browser interaction, campaign management, CRM writes and platform publishing.

### Intentionally not exposed as executable controls
- approval decisions until signed approval metadata and the full independent 4-Eyes workflow are surfaced;
- Kill Switch activation/release from the new dashboards because the existing route's Step-up check alone does not demonstrate the required independent 4-Eyes approval;
- purchases, charges, withdrawals, paid fallback and external publishing.

## Remaining live operational gaps

These remain separate from the local code and CI results:
1. ES256 private JWK/public JWKS configuration and owner/user signer validation on Staging.
2. D1 Migration 0032 remains unapplied on live Staging and Production.
3. Staging Smoke and Production Smoke remain skipped/not verified in the referenced CI run.
4. Pass/Hold HTTP/D1 integration and durable approval evidence remain incomplete.
5. Honeypot append-only SHA-256 evidence still needs a verified persistent D1 adapter and operational verification.
6. Voice, video and external platform providers still require independently verified adapters and credentials.
7. Production D1 remains outside this PR's execution scope; no production migration, secret, billing or deployment change is authorized.

## P1-4 test evidence

Run #52161915373 completed successfully on commit `d082f14d8a51795219529aac0582e1ec11f63529`:
- Vitest: 23 test files passed;
- smart-model-dispatcher: 13/13;
- triple-memory-guard: 5/5;
- Worker Runtime: 144/144;
- D1 migration and tenant-isolation checks passed;
- both Expo mobile app typechecks passed.

P1-4's CI test-coverage gate is satisfied by this run. This does not imply that external provider connections, live voice, durable Honeypot evidence, Staging Smoke or Production Smoke are complete.

## Non-negotiable controls

- PR #155 remains Draft and unmerged.
- `main` remains at `61f1d91ebcf2cfbd65a09b00a7e947a65fb05ed6`.
- `wrangler.production.toml` is not changed.
- No live D1 migration 0032 or 0033 is applied.
- Billing Kill Lock remains true and paid fallback remains false.
- No secret creation, production write or deployment is part of this delivery.
