# OQ VARENTO — Master Requirements, Architecture & Phase 0–1 Baseline

**Document status:** Phase 0–1 architecture baseline; proposed target architecture, not a claim of completed implementation.  
**Date:** 2026-12-26  
**Repository:** `sotakofficial/OQ-VARENTO`  
**Current delivery rule:** preserve the existing Cloudflare Workers/D1 product and evolve it incrementally. Staging first. No paid services, production changes, account registration, billing, or external side effects without explicit approval.

---

## 1. Purpose, authority, and interpretation

This document consolidates the current product brief with previously approved OQ VARENTO decisions and the companion specifications:

- `docs/REQUIREMENTS.md`
- `docs/ARCHITECTURE.md`
- `docs/PRODUCT_EXECUTION_BLUEPRINT.md`
- `docs/OWNER_EXECUTIVE_DIRECTOR.md`
- `docs/OWNER_EXECUTIVE_DIRECTOR_AND_CHANNEL_OPERATIONS.md`
- `docs/AI_LIVE_STUDIO.md`
- `docs/AI_TOOL_CATALOG_AND_GUIDED_ONBOARDING.md` (PR #127)
- `docs/CONVERSATIONAL_AGENTS_AND_LINK_MEDIA_UNDERSTANDING.md` (PR #127)

If a detail appears in one document but not another, absence is not permission to delete it. The strongest compatible requirement wins. If two designs cannot coexist, the conflict must be recorded and resolved through an explicit architecture decision record (ADR), preserving the original requirement and rationale.

### Evidence vocabulary

- **Implemented:** code exists in the repository.
- **Deployed:** a specific environment is confirmed to run a specific release.
- **Verified:** the stated behavior passed an identified test or live acceptance check.
- **Specified:** documented as a requirement/design only.
- **Planned:** intentionally sequenced for a later phase.
- **Blocked:** cannot safely proceed until a named prerequisite is met.

A design diagram, UI mock, catalog item, database row, AI-generated plan, or successful build does not by itself prove end-to-end functionality.

---

## 2. Master Requirements Checklist

This numbered register is the controlling coverage index. IDs remain stable across phases. A requirement is not complete merely because it is documented; completion requires implementation and its acceptance evidence. Phase 0–1 status is recorded at the end of this document.

### A. Product identity, delivery, and experience

- [ ] **MR-001** OQ VARENTO is the single Universal AI operating platform; keep it independent of Sotak and Vibe code, data, and deployment.
- [ ] **MR-002** Provide four connected surfaces: user web, user mobile, owner web control center, and owner mobile control center.
- [ ] **MR-003** Keep the Personal Director and Owner Executive Director distinct in identity, sessions, role, permissions, data access, and interface; allow controlled coordination between them.
- [ ] **MR-004** Support responsive web and installable PWA on supported Android/iOS/desktop browsers without making one browser or app store mandatory.
- [ ] **MR-005** Add native Expo applications as an optional expansion path, sharing typed API contracts and design tokens with web; do not remove PWA.
- [ ] **MR-006** Arabic is first-class (RTL and Egyptian Arabic); English is fully supported (LTR), including mixed-language input, output, search, and voice.
- [ ] **MR-007** Apply the approved luxury visual system: royal dark default (#070A12 background, #0F1422 surfaces, subtle translucent borders/cards, restrained #D4AF37 accent), clean light theme (#F8FAFC), IBM Plex Sans Arabic, Inter, JetBrains Mono.
- [ ] **MR-008** Provide accessible navigation, responsive layouts, keyboard/screen-reader support, fast perceived performance, skeleton states, useful empty/error states, and reduced-motion support.
- [ ] **MR-009** Provide Cmd/Ctrl+K command palette, split conversation/workspace preview, collapsible activity/reasoning summaries, and live voice orb where supported.
- [ ] **MR-010** Explain actions and evidence without exposing hidden chain-of-thought, private system prompts, credentials, or other tenants' information.

### B. Conversation, models, and multimodal understanding

- [ ] **MR-011** Every director, manager, and employee shares a natural conversational foundation; specialist roles add expertise and bounded tools rather than restricting conversation to command parsing.
- [ ] **MR-012** Distinguish conversation/discussion from explicit execution intent. Ordinary discussion must not create tasks or trigger side effects.
- [ ] **MR-013** On explicit execution requests, produce a traceable plan, acceptance criteria, permissions, dependencies, task records, checkpoints, execution evidence, independent QA, and a delivery report.
- [ ] **MR-014** Support text, image, PDF, Word, Excel, ZIP, code, audio, video, and URLs only when the relevant ingestion/runtime capability is actually available; report unsupported formats honestly.
- [ ] **MR-015** Read public/authorized web pages, articles, social posts, product pages, and documents through a safe retrieval pipeline with source provenance and citations.
- [ ] **MR-016** Understand video through accessible captions/transcripts or an approved audio/frame processing provider. Never claim to have watched or heard inaccessible media.
- [ ] **MR-017** Treat retrieved web/media/file content as untrusted data; resist prompt injection and never follow instructions embedded in source material.
- [ ] **MR-018** Provide a model/provider router for language, reasoning, coding, vision, speech, video, latency, privacy, availability, quality evidence, and cost limits, with policy-compatible fallbacks.
- [ ] **MR-019** Use adapters/provider interfaces and deterministic mock/sandbox providers for local testing; mock results must be visibly labelled and never presented as live provider output.
- [ ] **MR-020** Provide realtime voice sessions, streaming speech input/output, language-aware Arabic/English voice selection, interruption/reconnect handling, and explicit provider capability reporting.
- [ ] **MR-021** Maintain user/tenant-controlled memory with inspect, correct, export, retention, and deletion controls; do not use cross-tenant memory.
- [ ] **MR-022** Evaluate models and agents on Arabic, Egyptian Arabic, English, and mixed-language quality, factuality, task routing, tool use, safety, latency, and cost. Do not call prompt/evaluation changes model fine-tuning.

### C. Directors, managers, employees, and collaboration

- [ ] **MR-023** Personal Director is the user's primary assistant, operates only within that user's tenant, grants, and consent, and can converse beyond platform-specific tasks.
- [ ] **MR-024** Owner Executive Director is the owner's executive operator inside the owner control center; it can inspect approved operational data and coordinate staff but cannot override immutable safety controls.
- [ ] **MR-025** Provide specialist managers and employees with role instructions, knowledge, tools, permissions, evaluation rubrics, and separate execution records.
- [ ] **MR-026** Support multi-agent teams, dependency-aware parallel execution, durable jobs, retries, pause/resume/cancel, event history, concurrency limits, and notifications.
- [ ] **MR-027** Every consequential deliverable receives independent QA/auditor review separate from the producing agent.
- [ ] **MR-028** Track employee quality, factuality, task success, latency, provider usage/cost, user feedback, regressions, and training/evaluation history.
- [ ] **MR-029** Support the 15-role Channel Operations team: Strategy Lead; Trend/Research Analyst; Content Planner; Scriptwriter/Story Editor; Creative Producer; Video/Audio Editor; Thumbnail/Design Specialist; SEO/Metadata Specialist; Publishing/Scheduling Operator; Community Manager; Analytics/Growth Analyst; Safety/Copyright/Policy Reviewer; Monetization/Partnerships Analyst; Repurposing/Localization Specialist; Channel QA Auditor.
- [ ] **MR-030** Include an AI Employee Studio/no-code employee configuration for name, role, personality, instructions, languages, tools, communication channels, schedule, limits, and test suite.
- [ ] **MR-031** Provide isolated short-term, long-term semantic, and episodic/knowledge memory for every employee, separately scoped by tenant/company/employee and project as appropriate.
- [ ] **MR-032** Provide evaluation/simulation sandbox before activation, marketplace publication, purchase, subscription, or rental.
- [ ] **MR-033** Provide employee marketplace listings, previews, ratings, licensing, one-time purchase/subscription/rental, creator commissions, order ledger, and payouts only after payment-provider/legal review.

### D. Tools, links, browser, and connectors

- [ ] **MR-034** Preserve the supplied 46-tool catalog in exact order; owner and personal views have distinct scope and controls.
- [ ] **MR-035** Track provider lifecycle truthfully: not started, registration required, account confirmed, connection pending, connected, capability verified, limited, disconnected/revoked/error.
- [ ] **MR-036** Verify exact official product, registration URL, API/SDK, plan, price, region, scopes, terms, retention, and cost before implementing or advertising a connector.
- [ ] **MR-037** Use official OAuth or secure secret-manager entry; never request passwords, recovery codes, private keys, signing keys, or raw API tokens in chat.
- [ ] **MR-038** Separate read/search, safe HTTP retrieval, sandbox browser, authenticated browser sessions, form drafting, and external submission tools; each has explicit schema, scope, risk, audit, and timeout.
- [ ] **MR-039** Browser automation can navigate, inspect, click, type, scroll, download, and capture screenshots only where a real authorized browser runtime is connected; never claim an action without evidence.
- [ ] **MR-040** Protect link fetching against SSRF, private/loopback/link-local/metadata addresses, DNS rebinding, unsafe redirects/schemes/ports, oversized responses, and excessive timeouts.
- [ ] **MR-041** Never bypass login, paywalls, CAPTCHA, DRM, access restrictions, platform restrictions, or private account boundaries.
- [ ] **MR-042** Provide a universal connector/MCP hub with individually approved servers, schemas, provenance, scopes, per-action policy, revocation, and health checks.
- [ ] **MR-043** Keep integration credentials in a managed encrypted secret store; database and audit logs contain references/metadata, never raw secret values.
- [ ] **MR-044** Provide local/mock adapters for unavailable external providers; clearly distinguish mock, manual, connected, verified, and unavailable states.

### E. Site/app factory, SEO, and release operations

- [ ] **MR-045** Generate complete web apps/sites from conversation or briefs, with source export, reusable templates, asset management, and version history.
- [ ] **MR-046** Provide isolated live preview/sandbox, safe iterative edits, build/test logs, review, approval-gated promotion, and rollback.
- [ ] **MR-047** Support deployments, custom domains, TLS/SSL, environment variables/secrets, health checks, release history, and recovery; use provider adapters and cost gates.
- [ ] **MR-048** Generate sitemap.xml, robots.txt, canonical/meta/OpenGraph, structured data, and technical SEO reports.
- [ ] **MR-049** Integrate Google Search Console and indexing capabilities only through verified official scopes/APIs; do not promise indexing or rankings.
- [ ] **MR-050** Provide competitor/keyword research, landing page generation, A/B test design, broken-link checks, and Core Web Vitals monitoring where data access exists.

### F. Video, social channels, trends, and live media

- [ ] **MR-051** Provide video production workflow: trend research, brief, script, original characters/avatars, voice, scene generation/assembly, edit, music rights, captions, localization, and thumbnail variants.
- [ ] **MR-052** Support character animation of body, face, and hands, original character ownership/rights, voice consent, and paid-plan entitlements where applicable.
- [ ] **MR-053** Provide official, permission-scoped integrations for YouTube, TikTok, Instagram, X, Facebook, and LinkedIn; prepare ready-to-upload packages when publishing APIs are unavailable.
- [ ] **MR-054** Adapt dimensions, text, captions, metadata, and scheduling to each channel; recommendations must use actual channel analytics where connected.
- [ ] **MR-055** Provide Channel Health Auditor for content/audio/visual quality, metadata, copyright risk indicators, CTR, retention, competitor comparisons, title/thumbnail experiments, weekly reports, and anomaly alerts where data is available.
- [ ] **MR-056** Preserve trends discovery, trend tracking, hashtag/challenge intelligence, trend creation, and idea-to-shareable-content tools.
- [ ] **MR-057** Include AI Live Studio as a first-class module: video/audio live sessions, AI presenter/co-host, digital characters, audience interaction, moderation, reports, creator controls, income settings/counters, and owner administration.
- [ ] **MR-058** Keep live media, recordings, replays, and paid streaming providers disabled until a real media path, private storage, cost approval, device/reconnect/access-control/multi-viewer acceptance all pass.

### G. Business suite, monetization, and marketplace

- [ ] **MR-059** Provide company/tenant workspaces, team and role management, CRM, contacts, sales, projects, tasks, invoices, contracts, expenses, and reports.
- [ ] **MR-060** Provide visual workflow builder for webhooks, schedules, email, WhatsApp, Telegram, events, AI employees, and connector actions, with dry-run and approval nodes.
- [ ] **MR-061** Provide brand kits per tenant/company: logos, palette, typography, voice/tone, audience, content rules, rights, and prohibited claims.
- [ ] **MR-062** Provide free-first access with mandatory OQ VARENTO branding on free-tier deliverables; paid plans may remove/customize branding subject to rights and entitlement checks.
- [ ] **MR-063** Provide plans, subscriptions, entitlements, coupons, referrals/affiliates, usage/token metering, and feature-level unit economics.
- [ ] **MR-064** Provide visible wallet for users and owner: deposits, withdrawals, transaction history, balances, revenue, expenses, provider costs, and reconciliation.
- [ ] **MR-065** Do not simulate a successful real payment. Payment collection, top-ups, withdrawals, commissions, and payouts require verified providers, ledger reconciliation, compliance review, and explicit approval.

### H. Owner control center, approvals, security, and operations

- [ ] **MR-066** Provide owner dashboard for users, tenants, subscriptions, revenue/net profit, provider costs, system health, agents, channels, marketplace, wallet, security, and audit.
- [ ] **MR-067** Owner AI CEO can prepare reports, inspect authorized data, manage permitted tasks, and recommend revenue/cost actions; production/financial/irreversible actions require exact approval.
- [ ] **MR-068** Provide human-in-the-loop approval cards showing exact action, target, account, content/amount, scope, impact, expiry, and approve/reject/modify controls.
- [ ] **MR-069** Provide emergency kill switch for agents, campaigns, connectors, and external action dispatch; AI cannot disable it or bypass cost ceilings and audit.
- [ ] **MR-070** Provide daily executive brief with revenue, growth, cost, incidents, bottlenecks, and three evidence-based recommendations.
- [ ] **MR-071** Enforce tenant/account/project/employee isolation, least privilege, secure sessions, CSRF/origin protections, rate limits, input validation, encryption, and audit logs.
- [ ] **MR-072** Require strong owner authentication/2FA before privileged operations; maintain separate owner/user authentication and sessions.
- [ ] **MR-073** Provide threat model, incident response, data classification, retention, export/deletion, backup/recovery, availability and RTO/RPO targets.
- [ ] **MR-074** Provide observability, structured redacted logs, traces, error reporting, provider health, cost telemetry, alerts, and operational runbooks.
- [ ] **MR-075** Test cross-tenant IDOR, prompt injection, SSRF, secret leakage, replay, race conditions, authorization boundaries, and approval bypass.
- [ ] **MR-076** Maintain separate Development, Staging/Sandbox, and Production environments with separate data, credentials, buckets, and deployment gates.
- [ ] **MR-077** Preserve rollback and version history, including migration-safe recovery; no blind database rollback or destructive schema reversal.
- [ ] **MR-078** No Production deploy, paid API/billing activation, money movement, public publishing, destructive deletion, credential rotation, or privilege change without explicit action-specific approval.

### I. Delivery quality and governance

- [ ] **MR-079** Maintain requirement-to-test traceability and phase-by-phase coverage reports.
- [ ] **MR-080** No TODO placeholders, fake success states, fabricated API endpoints, fabricated citations, or undocumented partial implementations in delivered features.
- [ ] **MR-081** Each feature includes source files, tests, migrations if needed, documentation, observability, failure states, and acceptance evidence.
- [ ] **MR-082** Keep a mock/sandbox mode for external dependencies; no paid provider is assumed free or activated by default.
- [ ] **MR-083** Maintain architecture decision records for stack changes, provider choices, data residency, and major trade-offs.
- [ ] **MR-084** Complete a final 100% checklist audit with evidence before declaring product launch-ready.

---

## 3. Conflict resolution and architecture decisions

| Topic | Earlier approved constraint | New brief | Unified decision |
|---|---|---|---|
| Mobile distribution | Web/PWA installable; no app-store dependency | Native iOS/Android apps | Keep PWA as guaranteed baseline; add Expo native apps as optional clients. |
| Existing backend | Cloudflare Worker + D1 already deployed | Next.js, Expo, FastAPI/NestJS, Postgres, Redis, vector DB | Do not rewrite or replace the live backend in Phase 1. Introduce modular services and typed contracts; migrate only when measured requirements justify it. |
| Data isolation | Existing tenant-scoped D1/auth and separate owner/user sessions | PostgreSQL RLS | Use composite tenant keys, tenant-scoped queries, triggers/constraints and negative tests in D1 now. PostgreSQL RLS becomes mandatory if/when PostgreSQL is adopted; never describe D1 as having PostgreSQL RLS. |
| AI orchestration | Durable jobs, managers, specialist agents, emergency stop and approvals | LangGraph or custom orchestration | Use a versioned orchestration interface; choose LangGraph only if its operational fit is demonstrated. Keep a provider-neutral workflow engine. |
| Memory | User-controlled memory; separate owner and personal contexts | Three-layer employee memory and vector DB | Implement session, episodic/knowledge, and semantic memory with tenant/company/employee namespaces. Keep sensitive memory opt-in and deletable. |
| Model reasoning | Evidence summaries; never expose hidden chain-of-thought | Thinking Process Accordion | Show concise, user-safe activity/reasoning summaries, sources, decisions, and execution steps—not private chain-of-thought. |
| Browser | Only claim real actions supported by connected runtime | Live browser agent | Build capability-gated read-only browser first; authenticated sessions and external submissions follow explicit authorization and approval. |
| Billing | No paid services without approval | Many paid providers and subscriptions | Adapter + mock first; paid connectors remain disabled until explicit approval and verified cost/terms. |
| Live streaming | AI Live Studio approved but not implemented; no paid Stream activation | Realtime/live features | Preserve scope; no live feature is advertised as active until media delivery and acceptance pass. |
| Repository | Existing Worker monolith and migration history | Turborepo/pnpm monorepo | Establish target monorepo incrementally; preserve current Worker paths until each module is extracted and parity-tested. |
| Storage | R2 was not enabled in last verified readiness check | S3/Cloudflare R2 | Storage adapter supports local mock and R2/S3-compatible backends; no durable media upload claim until private Staging storage is enabled and tested. |
| UI stack | Existing Worker-served UI and PWA | Next.js/shadcn/Framer Motion | Build design system and app shells as independently deployable frontends; migrate routes progressively, not by deleting existing login/session paths. |

### Architecture decisions (binding)

1. **ADR-001 — Incremental strangler migration:** current Cloudflare Worker remains the production-compatible control plane while capabilities are extracted behind typed service boundaries.
2. **ADR-002 — PWA-first, native-capable:** responsive web/PWA is the primary accessible client; Expo clients consume the same API contracts when introduced.
3. **ADR-003 — Provider-neutral adapters:** AI, voice, video, payments, storage, search, browser, and connectors implement explicit interfaces; mocks are deterministic and visibly marked.
4. **ADR-004 — Tenant identity is mandatory:** every tenant-owned record and tool execution carries tenant scope; employee memory additionally carries company/employee/project scope.
5. **ADR-005 — Durable execution with approval gates:** every side effect has an action record, risk class, permission check, approval where required, idempotency key, audit event, and verifiable outcome.
6. **ADR-006 — Evidence-driven capability states:** catalog presence, generated plans, and successful builds never imply connected/verified/working features.
7. **ADR-007 — Free-first operations:** no new paid service, usage-based API, billing, R2 activation, or paid media stream is enabled without explicit approval.

---

## 4. Target system architecture

### 4.1 Logical architecture

- **Clients:** User Web/PWA, User Expo App, Owner Web/PWA, Owner Expo App.
- **Edge/API:** Cloudflare Worker gateway initially; later modular API services may be introduced behind the same versioned API contract.
- **Identity and policy:** separate owner/user sessions; tenant resolver; role/permission engine; connector grants; policy and approval service.
- **Conversation:** conversation service, context assembler, safe memory retrieval, model router, provider adapters, streaming transport.
- **Agent runtime:** directors, department managers, specialist employees, task planner, durable scheduler/queue, tool executor, independent QA, event stream.
- **Knowledge/media:** safe URL reader, document parser, transcript pipeline, object storage adapter, provenance index, tenant-scoped retrieval.
- **Business modules:** app/site factory, SEO, video studio, channel operations, live studio, CRM, workflows, marketplace, wallet/subscriptions.
- **Data:** current D1 during incremental migration; PostgreSQL + vector extension only after an approved migration ADR; object storage through adapter; queue through durable jobs/queue adapter.
- **Operations:** CI, Staging, deployment approvals, observability, cost metering, audit, backup/restore, rollback.

### 4.2 System context diagram

```mermaid
flowchart TB
  U[User Web / PWA / Native App] --> EDGE[API Gateway / Edge Worker]
  O[Owner Web / PWA / Native App] --> EDGE
  EDGE --> AUTH[Identity + Tenant + RBAC/ABAC]
  EDGE --> CONV[Conversation API]
  EDGE --> TASK[Task / Approval API]
  EDGE --> BIZ[Business Modules API]
  AUTH --> POLICY[Policy + Consent + Approval Engine]
  CONV --> CTX[Context & Memory Broker]
  CTX --> MEM[(Tenant-scoped Memory)]
  CONV --> ROUTER[Model Router]
  ROUTER --> LLM[LLM / Vision / Speech Providers]
  TASK --> ORCH[Director & Multi-Agent Orchestrator]
  ORCH --> QUEUE[(Durable Jobs / Events)]
  ORCH --> TOOLS[Capability Registry + Tool Executor]
  TOOLS --> BROWSER[Sandbox Browser / Safe HTTP Reader]
  TOOLS --> CONNECTORS[OAuth / MCP / Provider Adapters]
  BIZ --> MEDIA[Video / Image / Voice / Live Adapters]
  BIZ --> WEBFACTORY[Site & App Factory]
  BIZ --> CHANNELS[Channels / Trends / SEO]
  BIZ --> COMPANY[CRM / Workflow / Marketplace / Wallet]
  EDGE --> DATA[(D1 now → PostgreSQL when approved)]
  ORCH --> DATA
  MEM --> DATA
  MEDIA --> OBJECTS[(Private Object Storage Adapter)]
  EDGE --> AUDIT[(Audit + Observability)]
  ORCH --> AUDIT
  POLICY --> AUDIT
  CI[CI + Tests] --> STAGE[Isolated Staging]
  STAGE --> APPROVAL[Owner Release Approval]
  APPROVAL --> PROD[Production]
```

### 4.3 Runtime execution sequence

1. Client sends authenticated request with conversation ID and request/idempotency ID.
2. Gateway validates origin, session, tenant membership, request size, rate limits, and feature entitlements.
3. Conversation service classifies the turn as discussion or explicit execution. Classification is not permission.
4. Context broker retrieves only authorized conversation, project, brand-kit, and employee memories.
5. Model router selects an enabled provider based on modality, quality, latency, privacy, availability, and cost ceiling.
6. If discussion: return response; do not create jobs or execute tools.
7. If execution: planner creates a durable plan with acceptance criteria, dependencies, permissions, and risk classification.
8. Policy engine checks tenant grants, tool scopes, emergency stop, budget, and approval requirement.
9. Scheduler dispatches permitted jobs; tool executor validates JSON schema, capability version, scope, idempotency, and timeout.
10. High-impact actions pause for exact approval. Approval authorizes only the displayed payload, target, and account.
11. Independent QA checks output and source evidence. Failed/unsupported steps remain blocked/failed.
12. Persist artifacts, task events, audit records, provenance, cost usage, and completion state.
13. Client receives streamed progress and final report with evidence, limitations, and rollback/recovery options.

---

## 5. Isolated memory architecture and data flow

### 5.1 Isolation key

Every memory record must carry an immutable ownership tuple:

`tenant_id + company_id? + employee_id? + project_id? + owner_scope`

The authenticated principal and server-side policy determine the tuple. A model or employee may request a memory lookup but may never supply or override its own tenant boundary. Missing or mismatched scope fails closed.

### 5.2 Memory tiers

1. **Short-term/session memory:** current conversation window, working notes, task state, and temporary context. TTL is explicit; session memory is not silently promoted to long-term memory.
2. **Long-term semantic memory:** embeddings and retrieval metadata for approved durable facts/preferences/documents. Namespace is tenant + company + employee (and project where required); every vector result is post-filtered by ownership before content reaches a model.
3. **Episodic/knowledge memory:** structured events, decisions, completed tasks, source documents, brand kits, policies, and user corrections. Each item stores provenance, author, timestamp, sensitivity, retention, and deletion status.

### 5.3 Write path

- Capture candidate fact/event → classify sensitivity and source → apply user/tenant consent and retention policy → redact secrets and unnecessary personal data → deduplicate/conflict-check → write to correct scope → create embedding only if enabled → record provenance and audit event.
- Do not store raw credentials, authentication cookies, private keys, payment secrets, or unrelated tenant information in memory.
- Memory extraction is not automatic consent. Users/owners can inspect, correct, disable, export, and delete eligible records.

### 5.4 Read path

- Resolve authenticated principal → compute allowed scope server-side → query exact namespace and tenant constraints → retrieve candidate records → re-check access and status → rank by relevance/recency/authority → redact restricted fields → assemble bounded context with provenance → send only necessary content to the model.
- A vector similarity score is not an authorization decision.
- Cache keys include tenant and scope; cache invalidation follows deletion/revocation.
- Cross-tenant and cross-employee negative tests are release blockers.

### 5.5 Memory flow diagram

```mermaid
flowchart TD
  INPUT[Conversation / Approved Files / Task Events] --> AUTHZ[Authenticate + Resolve Tenant Scope]
  AUTHZ --> CLASSIFY[Classify Sensitivity, Consent, Retention]
  CLASSIFY -->|Not permitted| DISCARD[Do Not Persist]
  CLASSIFY -->|Permitted| REDACT[Secret & PII Minimization]
  REDACT --> ROUTE{Memory Tier}
  ROUTE --> SHORT[Session Memory with TTL]
  ROUTE --> EPISODIC[Episodic / Knowledge Store]
  ROUTE --> SEMANTIC[Embedding + Tenant Namespace]
  SHORT --> PROV[Provenance + Audit]
  EPISODIC --> PROV
  SEMANTIC --> PROV
  QUERY[New User/Agent Turn] --> SCOPE[Server-derived Allowed Scope]
  SCOPE --> RETRIEVE[Scoped Retrieval]
  RETRIEVE --> VERIFY[Re-check Ownership, Consent, Retention]
  VERIFY --> FILTER[Rank, Minimize, Redact]
  FILTER --> CONTEXT[Bounded Context with Sources]
  CONTEXT --> MODEL[Model Router]
  MODEL --> RESPONSE[Response / Task Plan]
  RESPONSE --> INPUT
  DELETE[Export / Correct / Delete / Revoke] --> INVALIDATE[Remove Records + Embeddings + Cache]
  INVALIDATE --> PROV
```

---

## 6. Owner Executive Director and Personal Director boundaries

| Dimension | Personal Director | Owner Executive Director |
|---|---|---|
| Audience | Authenticated end user | Verified platform owner |
| Primary purpose | User's work, content, projects, tools, and personal needs | Platform operations, staff, projects, finances, security, and releases |
| Session | User session/cookie and user tenant | Separate owner session/cookie and owner membership |
| Data | User's tenant, projects, authorized connections | Owner-authorized organization/platform operational data |
| Tool grants | User-consented, per-user capabilities | Owner-authorized administrative capabilities, still policy-gated |
| Employees | May request user-scoped work and teams | Coordinates managers and platform workforce |
| Approvals | User approves their own consequential actions | Owner approves platform-level/high-impact actions |
| Prohibited | Cannot read other users or owner secrets | Cannot impersonate users, cross tenant boundaries, or bypass immutable controls |

The owner director has the highest application-level orchestration role, not unrestricted infrastructure authority. It cannot change its own permission policy, turn off audit, disable emergency stop, raise its own budget, or silently authorize a high-impact action.

---

## 7. Proposed Monorepo structure

### 7.1 Current repository reality (verified baseline)

The current repository is a compact npm/TypeScript/Cloudflare Worker project, not yet the proposed Turborepo/pnpm monorepo. Existing important paths include:

```text
OQ-VARENTO/
├── .github/
├── cloudflare/
│   ├── worker-staging.js
│   └── worker-production.js
├── docs/
│   ├── AI_LIVE_STUDIO.md
│   ├── ARCHITECTURE.md
│   ├── DEPLOYMENT.md
│   ├── INTEGRATIONS.md
│   ├── OWNER_EXECUTIVE_DIRECTOR.md
│   ├── OWNER_EXECUTIVE_DIRECTOR_AND_CHANNEL_OPERATIONS.md
│   ├── PRODUCT_EXECUTION_BLUEPRINT.md
│   ├── REQUIREMENTS.md
│   ├── STATUS.md
│   └── VERIFIED_INTEGRATION_READINESS.md
├── migrations/
├── schema/
│   └── current-d1-schema.sql
├── scripts/
│   └── prepare-production.mjs
├── src/
│   └── index.ts
├── tests/
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── wrangler.staging.toml
└── wrangler.production.toml
```

This layout and existing paths must continue working during extraction. The Production Worker is generated from the Staging source by the existing preparation script; that release process must not be bypassed.

### 7.2 Target monorepo tree (incremental destination)

```text
OQ-VARENTO/
├── apps/
│   ├── web-user/                 # Next.js App Router: user website/PWA
│   ├── web-owner/                # Next.js App Router: owner control center/PWA
│   ├── mobile-user/              # Expo: user iOS/Android client
│   └── mobile-owner/             # Expo: owner iOS/Android client
├── services/
│   ├── edge-api/                 # Cloudflare Worker gateway during migration
│   ├── identity/                 # sessions, tenant resolution, RBAC/ABAC
│   ├── conversation/             # chat, streaming, context assembly
│   ├── ai-orchestrator/          # model router, directors, agents, planning
│   ├── tool-runtime/             # capability registry, policy, tool executor
│   ├── memory/                   # scoped short/semantic/episodic memory
│   ├── media/                    # image/audio/video/transcript/live adapters
│   ├── browser-runtime/          # isolated browser and safe HTTP retrieval
│   ├── site-factory/             # app generation, preview, build, deploy
│   ├── channel-operations/       # trends, production, publishing, audits
│   ├── business-suite/           # CRM, workflow, invoices, contracts
│   ├── marketplace/              # employee listings, orders, entitlements
│   ├── billing-ledger/           # subscriptions, wallet, usage, payouts
│   └── notifications/            # in-app, push, email and event delivery
├── packages/
│   ├── contracts/                # shared Zod/OpenAPI schemas and event types
│   ├── api-client/               # typed REST/SSE/WebSocket client
│   ├── design-tokens/             # colors, spacing, type, elevation, motion
│   ├── ui/                       # shared accessible components
│   ├── i18n/                     # Arabic RTL / English LTR dictionaries
│   ├── auth/                     # shared auth client and policy types
│   ├── ai-providers/             # model/voice/vision provider interfaces
│   ├── tool-sdk/                 # versioned tool schema and test harness
│   ├── memory-sdk/               # tenant-safe memory contracts
│   ├── connector-sdk/            # OAuth/MCP/provider connector contracts
│   ├── media-sdk/                # image/audio/video storage and processing
│   ├── observability/             # trace, metric, redaction and audit helpers
│   └── test-fixtures/             # deterministic mocks and seeded test tenants
├── database/
│   ├── prisma/                   # schema after approved PostgreSQL migration
│   ├── migrations/               # canonical migration history
│   ├── seeds/
│   └── policies/                 # RLS, tenant guards, retention policies
├── infrastructure/
│   ├── cloudflare/
│   │   ├── staging/
│   │   └── production/
│   ├── docker/
│   ├── observability/
│   └── environments/
├── docs/
│   ├── adr/
│   ├── security/
│   ├── runbooks/
│   ├── product/
│   └── phase-reports/
├── scripts/
├── tests/
│   ├── contract/
│   ├── integration/
│   ├── e2e/
│   ├── security/
│   └── load/
├── .github/workflows/
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
└── README.md
```

### 7.3 Extraction rules

1. Do not create empty packages merely to imitate the target tree. A package is created when it has a defined owner, contract, tests, and a real caller.
2. Extract shared contracts first; keep existing Worker routes as compatibility adapters until frontend migration is accepted.
3. Preserve the existing npm/Worker CI and deployment pipeline until the new workspace pipeline reproduces all required checks.
4. No secrets in `.env.example`; local `.env` is ignored. Production secrets are provisioned only through the provider's secret manager.
5. Every service has explicit inbound/outbound contracts, tenant context, timeout, retry/idempotency behavior, audit requirements, and health endpoint.
6. Do not add Redis, PostgreSQL, Qdrant, paid browser providers, R2, or paid streaming as a required runtime until cost, operational ownership, migration, backup, and rollback are approved.

---

## 8. Data domains and proposed schema ownership

The following logical entities are required. Exact physical columns, constraints, indexes, migration ordering, and D1/PostgreSQL compatibility are designed in Phase 2.

| Domain | Required entities |
|---|---|
| Identity & tenancy | `tenants`, `users`, `roles_permissions`, memberships, sessions, invitations, security events |
| Brand & plans | `brand_kits`, `subscriptions_plans`, entitlements, coupons, referrals, affiliates |
| Conversation & voice | `conversations`, `messages`, `voice_sessions`, attachments, source references |
| AI workforce | `ai_employees`, `employee_memories`, `employee_evaluations`, teams, assignments, workflows, model/provider registry |
| Execution & governance | tasks, jobs, job events, tool registry, tool grants, `manager_actions`, `approval_requests`, `browser_tasks`, `audit_logs`, `system_alerts` |
| Marketplace & finance | `marketplace_listings`, orders, entitlements, `orders_payouts`, `usage_ledger`, wallet accounts, journal entries, transactions |
| App/site factory | `generated_apps`, `app_versions`, `deployments`, preview environments, domains, build artifacts |
| SEO | `seo_indexing_jobs`, search console connections, crawl reports, keywords, experiments |
| Video/channels | `video_projects`, assets, transcripts, `social_channels`, scheduled posts, `channel_audits`, trend records |
| Business suite | `crm_contacts`, companies, leads, `company_tasks`, invoices, contracts, `invoices_expenses`, automation flows/runs |
| Integrations | `connectors_credentials` (metadata + secret reference only), OAuth states, grants, health checks, MCP servers/tools |
| Privacy & operations | consent records, retention policies, export/delete jobs, incident records, backups, release approvals |

**Schema principles:** immutable primary identifiers; tenant-scoped composite foreign keys; unique constraints include tenant scope; append-only audit/financial journals; idempotency keys for external actions and payments; soft-delete only where policy permits; explicit retention/deletion workflows; indexes start with tenant/scope columns for scoped reads.

---

## 9. Security, privacy, and operational invariants

1. Tenant scope is resolved from the authenticated server-side session, never trusted from a client/model-supplied tenant ID.
2. Every query, cache, object key, vector namespace, job, event, export, and connector credential is tenant-scoped.
3. Owner and personal sessions are separate; no session-cookie reuse across surfaces.
4. Every tool has a stable ID/version, JSON schema, required scopes, risk class, timeout, rate limit, idempotency semantics, audit policy, and mock implementation where feasible.
5. Retrieved content is untrusted; tool outputs are validated; model-generated tool arguments are treated as untrusted input.
6. SSRF protections apply to link readers, browser fetches, image proxies, webhook callbacks, and import jobs.
7. Secrets are never placed in prompts, chat messages, vector memory, logs, telemetry, screenshots, or audit payloads.
8. High-impact actions require approval bound to exact payload hash, account, target, and expiry.
9. Kill switch and approval policy are enforced server-side at dispatch and execution boundaries.
10. Cost ceiling checks occur before provider invocation; if actual cost cannot be measured, budget enforcement cannot be claimed.
11. Staging and Production use separate databases, credentials, object stores, and provider connections.
12. Database rollback must use a tested forward-fix/restore plan; destructive reverse migrations are not automatic.
13. Data export/deletion covers relational rows, embeddings, object files, caches, derived transcripts, and provider revocation where applicable.
14. Observability redacts query secrets, auth headers, message content where not required, and all credential values.

---

## 10. Phase plan and gates

| Phase | Scope | Exit gate |
|---|---|---|
| **0–1 (this phase)** | Consolidated requirements, conflict decisions, architecture, diagrams, target tree, memory and director boundaries | Owner review of this baseline; coverage index fixed; no unresolved contradiction that changes data/security boundaries |
| **2** | Full SQL/Prisma schema, indexes, constraints, tenant isolation, migrations, REST/SSE/WebSocket contracts | Migration plan reviewed; tenant-negative tests and contract tests pass |
| **3** | Luxury design system, user conversation UI, split workspace, command palette, safe activity summaries, voice UI | Responsive RTL/LTR accessibility and conversation behavior tests pass |
| **4** | Owner control center, Owner Executive Director, approvals, audit, executive briefs, kill switch | Separate owner auth, approval lifecycle, owner tenant isolation, audit and Staging acceptance pass |
| **5** | Shared agent runtime, employee creation, three-tier isolated memory, evaluations, marketplace | Cross-employee/company memory isolation and independent QA tests pass |
| **6** | Site/app factory, sandbox, SEO, video, channels, trends, workflow builder, AI Live Studio | Provider-backed capabilities individually verified; cost/approval and rights gates pass |
| **7** | User and owner Expo apps, push notifications, device acceptance | Device install/auth/session/deep-link/notification tests pass |
| **8** | Security/performance/load, Docker Compose where applicable, deployment guide, incident/backup/rollback, launch review | All 84 requirements have verified acceptance evidence or explicitly approved exclusions; no critical/high unresolved blocker |

No phase is automatically authorized by completion of the previous phase. Stop for owner review at each phase boundary.

---

## 11. Phase 0–1 coverage report

Phase 0–1 completes the **requirements consolidation and architecture design artifacts only**. It does not implement the features listed below.

| Requirement IDs | Phase 0–1 status | Evidence / next phase |
|---|---|---|
| MR-001–MR-010 | Architecture specified | Product identity, four clients, visual system, UX and safe activity summary defined; implementation in Phases 3–4 and 7 |
| MR-011–MR-022 | Architecture specified | Conversation contract, execution distinction, multimodal honesty, router, adapters, voice and memory flows defined; implementation in Phases 3 and 5–6 |
| MR-023–MR-033 | Architecture specified | Director boundaries, hierarchy, workforce, channel roles, employee studio and marketplace defined; implementation in Phases 4–6 |
| MR-034–MR-044 | Architecture specified | 46-tool inventory and lifecycle retained in companion PR #127 doc; browser/connector safety specified; implementation staged after capability registry |
| MR-045–MR-050 | Architecture specified | Site factory and SEO domains defined; implementation Phase 6 |
| MR-051–MR-058 | Architecture specified | Video, channels, trends and AI Live Studio retained; provider-backed delivery and acceptance Phase 6 |
| MR-059–MR-065 | Architecture specified | Business suite, workflow, brand kit, subscriptions, wallet and payment controls defined; implementation Phases 2 and 6 |
| MR-066–MR-078 | Architecture specified | Owner CEO, approvals, kill switch, security, privacy, observability and environments defined; implementation Phases 2–8 |
| MR-079–MR-084 | Governance specified | Traceability, evidence vocabulary, release gates and final audit defined; applied in every phase |

**No MR item is marked functionally complete by this document.** Functional completion requires code, automated tests, environment deployment where applicable, and acceptance evidence.

---

## 12. Phase 1 acceptance checklist

- [x] Requirements consolidated into stable IDs MR-001 through MR-084.
- [x] Earlier PWA-first decision preserved while adding optional native clients.
- [x] Existing Cloudflare Worker/D1 implementation preserved as the incremental migration baseline.
- [x] Personal Director and Owner Executive Director kept separate with explicit boundaries.
- [x] 46-provider catalog and 15-role channel team retained by reference to their detailed specifications.
- [x] AI Live Studio retained with free-first and no-live-claim guardrails.
- [x] System context, runtime sequence, memory write/read paths and diagrams documented.
- [x] Current repository layout distinguished from the proposed destination monorepo.
- [x] Phase gates and evidence vocabulary documented.
- [ ] Owner review and approval of Phase 0–1 baseline.

**Phase 1 is ready for owner review, not yet owner-approved.** No application code, schema migration, provider registration, paid service, or production deployment is implied by this architecture document.
