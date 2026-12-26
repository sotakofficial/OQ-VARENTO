# OQ VARENTO — AI Tool Catalog and Guided Connection

Status: approved product specification and integration inventory. Listing a provider does not mean an account is registered, connected, tested, available, free, or authorized.

## Product placement

The catalog is available from two distinct surfaces:

- **Owner Executive Director / owner control panel:** organization-wide provider inventory, connection ownership, capability and permission review, employee/tool assignment, cost and quota visibility, integration health, audit history, and owner-level disable controls.
- **Personal Director / user application and website:** a user's own connected tools, guided registration and connection, per-tool consent, personal permissions, and disconnect controls. It must never expose owner credentials, organization-wide connections, or other users' integrations.

Both directors can explain tools conversationally. Neither should turn ordinary discussion into account creation, OAuth, payment, publishing, or other side effects.

## Guided onboarding lifecycle

Each catalog entry has an explicit state:

1. Not started.
2. Registration required — show the verified official registration destination and a concise checklist.
3. Account created — user confirms this; do not infer it from opening a page.
4. Connection pending — begin only through an official OAuth/API/MCP flow with a clear scope preview.
5. Connected — persist only provider identity and encrypted/managed credentials; never show secrets to the model or in logs.
6. Capability verified — run a non-destructive health check and record timestamp, supported actions, limits, and evidence.
7. Limited / action approval required — connected but only some capabilities are available.
8. Disconnected / revoked / error — show reason and recovery guidance.

The UI must guide one provider at a time in the exact catalog order below when the owner chooses sequential onboarding. It may also let the owner skip an unavailable provider and return later. Opening a registration page is not account registration. A manual connection is not verified until a test passes.

## Provider inventory — owner-supplied order

| # | Provider | Intended category | Initial connection approach |
|---:|---|---|---|
| 1 | Gemini / Nano Banana | Image generation | Official Google account / API or supported product integration |
| 2 | Muse | Image generation and building | Verify exact official product and supported integration before linking |
| 3 | FLUX | Image generation and Arabic text | Identify the chosen FLUX host/provider; model family alone is not an account integration |
| 4 | Viralio | Image generation | Verify official product, domain, API and terms |
| 5 | Leonardo | Image generation | Official account / API if available |
| 6 | Ideogram | Image generation and text rendering | Official account / API if available |
| 7 | ChatGPT | Review and reasoning | OpenAI account / approved API integration |
| 8 | Grok | Review and reasoning | xAI account / approved API integration |
| 9 | Canva | Design | Official OAuth / supported integration |
| 10 | Figma | UI design | Official OAuth / API token flow with minimum scopes |
| 11 | Krea | Image and video | Verify product API and plan limits |
| 12 | Flow | Video generation | Confirm exact Google Flow product and integration path |
| 13 | HeyGen | Video generation / avatars | Official API integration |
| 14 | Luma | Video generation | Official API integration |
| 15 | Kling | Video generation | Verify official API access and region/plan limits |
| 16 | Vidnoz | Video generation | Verify official integration and API availability |
| 17 | Akool | Video generation | Official API integration if available |
| 18 | sync.so | Lip-sync | Official API integration |
| 19 | FreeLipSync | Lip-sync | Verify exact project, hosting and API; prefer local/self-hosted if safe |
| 20 | ElevenLabs | Speech generation | Official API integration; consent and voice-cloning safeguards |
| 21 | Gemini TTS | Speech generation | Google account / approved API integration |
| 22 | Antigravity | Coding | Verify exact product and supported integration before linking |
| 23 | Claude | Coding and reasoning | Anthropic account / approved API integration |
| 24 | Qwen | Review and reasoning | Identify hosting endpoint and model/API terms |
| 25 | DeepSeek | Coding and reasoning | Official API integration if approved |
| 26 | Perplexity | Web research | Official API integration; preserve citations and source URLs |
| 27 | NotebookLM | Research and summaries | Verify supported official integration; do not automate private account UI without authorization |
| 28 | n8n | Workflow automation | Self-hosted or official cloud instance; scoped credentials and webhook validation |
| 29 | Clay | Data enrichment | Official API integration; privacy and lawful-basis checks |
| 30 | PWABuilder | PWA tooling | Public web workflow / supported CLI; no account assumed |
| 31 | decompiler.com | APK analysis | Treat uploads as sensitive; verify privacy, retention and supported API first |
| 32 | Sentry | Error monitoring | Official OAuth/API with project-level scopes |
| 33 | Codemagic | Build automation | Official integration / repository connection |
| 34 | Diawi | App distribution | Verify current API, account and distribution controls |
| 35 | Appetize | App preview/testing | Official API if available; upload approval and data controls |
| 36 | gofile | File sharing | Verify API, retention, access and public-link risks |
| 37 | apksigner | APK signing | Prefer local Android build tooling; private signing keys must never be uploaded to an AI provider |
| 38 | Instinct | Agent/runtime integration | Verify exact service, official URL, API/MCP endpoint and owner intent |
| 39 | VidoGrid | Video tooling | Verify exact product, official URL and API before connection |
| 40 | Google AI Studio | Model prototyping | Google account / approved API-key flow through secret manager |
| 41 | GitHub | Source control and CI | GitHub App or fine-grained token, least privilege, repository allowlist |
| 42 | Apktool M | Android package tooling | Local/manual workflow; do not assume cloud API |
| 43 | Code on the Go | Mobile coding | Verify exact app/product and supported file/workspace integration |
| 44 | Shizuku | Android device bridge | Explicit device-side opt-in; never silently elevate device privileges |
| 45 | MarkItDown | File conversion | Prefer local/self-hosted execution; enforce file-size/type limits and malware controls |
| 46 | MCP | Tool interoperability | Register individually approved MCP servers/tools with schema, provenance, scopes and per-action policy |

## Required metadata for every integration

- Stable provider ID, display name, category, official website and registration URL (verified before display).
- Exact product/edition and integration type: OAuth, API key, MCP server, local executable, browser-assisted manual workflow, or unsupported.
- Account owner and scope: personal user, tenant, or owner-only organization connection.
- Credential reference stored in a secret manager; never raw credential values in D1, chat history, prompts, analytics, or audit payloads.
- Capabilities: read, generate, edit, upload, publish, execute, delete, administer — each separately declared.
- Required scopes, preconditions, region/plan restrictions, quotas, data handling, retention and estimated cost model.
- Free/paid/unknown status with source and last verification date. Never promise a free tier based on an assumption.
- Connection state, health-check evidence, last successful use, error state, disconnect/revoke status.
- Assigned employee roles and explicit denied capabilities.
- Approval policy and audit events for every consequential action.

## Non-negotiable security and consent

- Never request passwords, recovery codes, private keys, signing keys, or raw API tokens in chat.
- Use official OAuth wherever available. For API keys, provide a secure secret-entry surface backed by a secret manager; show the secret only once if the provider requires it.
- Preview OAuth scopes and actions before consent; use least privilege and tenant isolation.
- No account creation, terms acceptance, paid plan selection, billing activation, credit purchase, or API spend without explicit user/owner confirmation.
- No publishing, external messages, email sends, calls, destructive deletes, APK signing, production deployment, or money movement without explicit action-specific approval.
- The AI director cannot disable or override emergency stop, cost ceilings, approval requirements, or audit logging.
- Disconnect must revoke provider access where supported and remove/disable stored credentials safely; preserve non-secret audit evidence.
- Treat uploaded APKs, documents, images, videos and third-party outputs as untrusted input.

## UI/UX requirements

- Add a searchable **Tools & Connections** section to both owner and user navigation.
- Owner view: all 46 entries, ordered onboarding queue, category filters, connection health, assigned employees, permission matrix, usage/cost evidence, and global disable control.
- User view: only that user's integrations, clear privacy/scope explanation, connect/test/disconnect actions, and no organization-level controls.
- Guided assistant flow: explain one provider, open its verified official registration page, wait for the user to confirm account creation, then guide the secure connection and test. Never claim to have registered the user.
- Provide empty, loading, connected, limited, needs-attention, disconnected, and error states; accessible Arabic RTL and English; dark/light themes.
- Provide keyboard/screen-reader labels and avoid rendering secret values in page source or browser logs.

## Acceptance tests

1. The owner catalog shows exactly 46 entries in the supplied order and can progress one-by-one without changing order.
2. The personal catalog is strictly scoped to the authenticated user's tenant and user; a second user cannot read or alter another user's connections.
3. Owner-only provider credentials and status details are not exposed to personal users or employee prompts.
4. A registration link opening does not mark an account as created or connected.
5. A provider is marked connected only after a valid OAuth callback or secure credential save; verified only after a successful health check.
6. Revoked, expired, invalid, unavailable and unsupported integrations show truthful states and never claim success.
7. No paid provider, subscription, billing, credit purchase or metered API call is activated without explicit confirmation.
8. High-impact capabilities are independently permissioned and require action-specific approval; emergency stop and audit cannot be bypassed.
9. Secrets never appear in chat, model context, logs, audit payloads, exports or UI after entry.
10. Unsupported products/APIs are marked “manual / verify availability” rather than receiving fabricated endpoints or integration status.

## Delivery sequence

1. Ship the catalog and onboarding UI with all entries clearly marked unconnected/unverified.
2. Add tenant-scoped integration records, secret-manager references, OAuth state/CSRF protection, audit events and revoke lifecycle.
3. Integrate providers individually, beginning with free/local or already-authorized services; verify official URLs, API support, pricing and terms before implementation.
4. Add tool capability grants to employee roles and both directors, with per-action approvals and usage metering.
5. Add provider health checks, failure recovery, regression tests and user-facing evidence.

A catalog entry is not an integration. Only a verified, authorized and tested connection may be advertised as usable.
