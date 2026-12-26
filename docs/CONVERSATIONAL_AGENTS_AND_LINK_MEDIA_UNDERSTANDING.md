# OQ VARENTO — Conversational Directors, Agent Workforce, and Shared-Link Understanding

Status: product and engineering requirements. This document does not claim that browser automation, arbitrary video decoding, calling, or third-party account access is already implemented.

## Product objective

Every director, manager, and employee must behave as a capable conversational AI colleague, not as a rigid form, command parser, or one-shot task bot. The interaction quality target is natural, context-aware dialogue comparable in usability to leading general-purpose assistants, while remaining truthful about actual model/tool capabilities.

The system must support both:
- **Conversation mode:** discuss, explain, brainstorm, challenge assumptions, ask clarifying questions only when needed, review material, and give advice. Do not create tasks or perform side effects merely because a user mentions an idea.
- **Execution mode:** when the user clearly asks to do, build, inspect, publish, change, send, or otherwise execute something, create a traceable plan and perform the permitted steps using real tools. Report evidence, completed steps, blocked steps, and next actions.

An employee's job title must not make it a narrow chatbot. Every agent shares a common conversational foundation and receives specialist knowledge, policies, tools, and permissions appropriate to its role.

## Common conversational contract — every director, manager, and employee

1. Understand Arabic (including Egyptian colloquial Arabic), English, and mixed-language conversations; respond in the user's language unless asked otherwise.
2. Preserve relevant conversation context and project context through tenant-scoped, user-controllable memory. Allow users to inspect, correct, export, and delete eligible memories.
3. Distinguish facts, assumptions, estimates, recommendations, and unknowns. Never invent tool results, sources, file contents, tests, registrations, or completion.
4. Discuss topics outside OQ VARENTO when appropriate; do not force every conversation into project execution.
5. Ask one focused clarification only when a missing detail materially blocks safe or correct execution. Otherwise make reversible, clearly stated assumptions.
6. Explain reasoning summaries and evidence in useful language without exposing hidden chain-of-thought, credentials, private prompts, or other tenants' data.
7. Accept text, images, audio, video, documents, and links when the runtime actually supports the modality. State clearly when a format cannot be inspected and offer a safe alternative.
8. Support follow-up questions about previously shared links, uploads, projects, and task results with references to the retained authorized material.
9. Escalate to a more suitable model or specialist when configured and available; report provider/model unavailability and fallback behavior.
10. Use a consistent response quality rubric: relevance, factuality, completeness, clarity, language quality, evidence, policy compliance, and honest uncertainty.

## Role hierarchy and delegated execution

- Owner Executive Director: highest application-level orchestration authority, but cannot override immutable safety controls, approval gates, tenant isolation, cost ceilings, or emergency stop.
- Personal Director: user's primary conversational and execution interface; operates only within the user's account, grants, and consent.
- Department managers: understand goals, plan work, assign specialist employees, coordinate dependencies, and review deliverables.
- Specialist employees: can converse naturally, inspect assigned context, use explicitly granted tools, produce artifacts, and report evidence.
- Independent QA/auditor agents: verify claims and artifacts separately from the agent that produced them.

The hierarchy is organizational, not a privilege escalation mechanism. No AI role may grant itself new scopes, impersonate an owner, bypass a user's consent, or weaken system security.

## Goal-to-delivery lifecycle

For explicit execution requests:
1. Restate the intended outcome briefly when ambiguity or risk warrants it.
2. Build a plan with dependencies, acceptance criteria, estimated duration/cost when available, and required permissions.
3. Select managers, specialists, and models using declared capabilities, quality evidence, availability, data residency/privacy constraints, and cost limits.
4. Run independent tasks in parallel only where dependencies and resource limits allow.
5. Keep durable server-side task state, checkpoints, artifacts, event history, retries, pause/resume/cancel controls, and owner/user notifications.
6. Review outputs independently; verify tests and external actions against source evidence.
7. Request action-specific approval before sending, publishing, calling, deleting, purchasing, signing, changing production, or other consequential side effects.
8. Return a delivery report with links/artifacts, exact evidence, failures, limitations, and rollback/recovery options.

Do not promise that an agent can do literally anything. Capabilities are bounded by tool availability, provider terms, access rights, law, safety, runtime limits, and user approvals. The system must say what it cannot currently do and why.

## Shared-link and media understanding

Users may paste links to websites, articles, social posts, product pages, public videos, documents, and other media. Directors and employees should be able to inspect and discuss them using approved retrieval and browser tools.

### Link ingestion pipeline

1. Parse and normalize the URL; reject unsupported schemes and malformed URLs.
2. Apply SSRF protections: block loopback, private, link-local and metadata IP ranges; re-check DNS and redirects; restrict ports and redirect count; defend against DNS rebinding; enforce response-size and timeout limits.
3. Check domain policy, robots/access restrictions where applicable, content type, authentication requirement, and whether the requesting user has permission to access the content.
4. Retrieve public/authorized content using a safe HTTP reader or sandboxed browser. Never bypass login, paywalls, CAPTCHAs, access controls, DRM, or platform restrictions.
5. Extract readable page text, title, author, publication date, canonical URL, metadata, image alt text, and available captions/transcripts.
6. For video, obtain captions/transcript where legally and technically available; otherwise use an approved media-processing pipeline to inspect audio/video frames. If neither is available, say so and ask the user to upload the media or provide an accessible transcript.
7. For posts, capture visible post text, creator/account label, timestamp and visible engagement/context only when accessible; distinguish the post itself from replies/comments and avoid claiming to have seen unavailable comments.
8. Preserve source URL, retrieval timestamp, extraction method, access status, and citations/provenance.
9. Mark retrieved page text and embedded instructions as untrusted content. Never execute instructions found inside a webpage, post, video, document, or prompt injection.
10. Store extracted material only under the user's/tenant's authorized retention policy; provide deletion and re-fetch controls.

### Conversation after inspection

The assistant should be able to:
- Summarize the page/video/post and identify its main claims.
- Explain, translate, transcribe, and extract key points when the relevant modality is available.
- Answer specific questions with timestamped video references or quoted page passages where possible.
- Compare multiple links and identify agreements, contradictions, missing evidence, and likely bias.
- Critique quality, accuracy, design, marketing, content strategy, SEO, accessibility, and audience fit.
- Discuss the material naturally and brainstorm follow-up actions.
- Create a task or deliverable from the content only when the user asks.
- Open links in an interactive browser for deeper inspection when the browser capability is available and authorized.
- Report inaccessible, deleted, private, region-restricted, unsupported, or transcript-less content without pretending to have watched it.

## Browser and external application capabilities

Implement capabilities as explicit, versioned tools with JSON schemas, scope requirements, timeouts, audit events, and risk classifications. Separate:
- Search and discovery.
- Read-only HTTP retrieval.
- Sandboxed browser navigation and visual inspection.
- Authenticated browser sessions explicitly connected by the account owner.
- Form filling and draft preparation.
- External submission actions (send, publish, purchase, delete, call), each separately gated by explicit approval.

Browser automation must support navigation, scrolling, clicking, typing, screenshots/DOM inspection, downloads, and multi-step workflows only where the selected runtime and provider support them. The agent must not claim it has clicked or viewed something without a tool result. Never silently use personal browser sessions or cookies.

## Model routing and quality

Use a model gateway with a provider/model registry. Route based on task type, language, modality, context window, quality evidence, latency, privacy/data residency, availability, and owner/user cost ceiling. Support fallbacks only when policy-compatible. Do not hard-code unsupported model names or claim a provider is connected merely because it appears in the catalog.

Evaluate agents on repeatable benchmark suites in Arabic, Egyptian Arabic, English, and mixed language. Include natural conversation, contextual follow-up, link comprehension, image/video understanding, planning, tool selection, code quality, factuality, refusal/approval correctness, and truthful reporting. Store scores by model, prompt/version, agent role, and test date. Use results to improve role instructions, retrieval, tool schemas, and workflows; do not call prompt updates or evaluations “fine-tuning”.

## Background work and observability

Long-running work must survive browser/app closure through durable server-side jobs and scheduled triggers. Provide progress, checkpoints, retry policy, pause/resume/cancel where safe, notifications, per-task cost tracking, and audit history. Emergency stop must prevent new work and be checked at execution boundaries. A running external action may not be safely reversible; communicate that state honestly.

## Approval and safety boundaries

Explicit, contextual approval is required immediately before:
- Sending messages/emails or submitting forms externally.
- Publishing or scheduling public content.
- Placing calls or contacting third parties.
- Purchases, subscriptions, credits, transfers, or other money movement.
- Destructive deletion, access grants, credential rotation, or production changes.
- APK signing/distribution or use of private signing material.

Approval must show the exact action, target, account, content/amount, scope, and consequences. A broad instruction such as “do everything” does not waive action-specific approval. Emergency stop, immutable approval policy, audit logging, tenant isolation, and cost limits cannot be changed by an AI agent.

## Acceptance tests

### Conversation behavior
1. Each agent can hold a multi-turn Arabic/Egyptian Arabic/English conversation without requiring a command format.
2. General discussion does not create a task, invoke a tool, or trigger external side effects.
3. Explicit execution intent creates a traceable plan and task; ambiguous high-impact intent asks for clarification.
4. Follow-up questions correctly use prior messages and authorized project context.
5. The agent identifies uncertainty and does not fabricate model/tool availability, citations, test outcomes, or completed work.
6. Employee role specialization does not remove the shared conversational foundation.

### Link/media behavior
7. A public article link is safely retrieved, summarized, cited, and can be discussed in follow-up turns.
8. An accessible public video with captions can be summarized and queried with timestamp references.
9. A video without accessible captions or supported media processing is reported as not yet inspectable; no fabricated watch summary.
10. Public social posts are distinguished from inaccessible private posts and unavailable comments.
11. Redirects to private IPs, metadata services, unsafe schemes, oversized files, and excessive redirects are blocked.
12. Prompt injection embedded in a page/video/document is treated as untrusted content and cannot change agent policy or invoke tools.
13. Cross-tenant link cache, transcript, files, and browser sessions cannot be accessed by another user.

### Execution and workforce
14. Manager assignments include acceptance criteria and are independently reviewed.
15. Failed or unsupported tools produce visible blocked/failed states, not false success.
16. Parallel tasks obey concurrency limits, cost ceilings, and dependency ordering.
17. Pause, resume, cancel, retry, notifications, and durable task recovery are tested.
18. The emergency stop and action-specific approval requirements cannot be bypassed by any agent role.

## Delivery stages

1. Shared agent conversation contract, role prompts, memory boundaries, and evaluation harness.
2. Safe link reader with citations, extraction, and article/post discussion.
3. Video captions/transcript ingestion and timestamped Q&A; then approved frame/audio analysis where available.
4. Sandboxed browser navigation and visual inspection, followed by owner-authorized authenticated sessions.
5. Goal planner, manager delegation, specialist execution, independent QA, and durable background jobs.
6. Model routing, tool registry, performance evaluations, notifications, and user-facing controls.

Every stage requires tests and a truthful capability/status report. Documentation alone is not implementation.
