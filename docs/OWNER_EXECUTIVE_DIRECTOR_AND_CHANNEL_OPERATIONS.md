# Owner Executive Director and Channel Operations

Status: approved implementation specification; not a claim that all capabilities are deployed.

## Product contract

The Owner Executive Director is the single conversational control surface for the owner. It must behave as a general-purpose assistant, not a project-only command form.

- Discuss any subject naturally: answer questions, reason, brainstorm, challenge assumptions respectfully, suggest options, and maintain conversational context.
- Use OQ VARENTO project knowledge when relevant, without forcing unrelated conversations back to the project.
- Distinguish discussion from execution. Questions, brainstorming, and hypothetical language never dispatch jobs. Explicit instructions such as "نفّذ", "ابدأ", "اشتغل", "طبّق" or a clear approval of a proposed plan can dispatch work.
- Before high-impact operations, summarize target, scope, expected effect, risks, rollback path, and required permission; require explicit confirmation for external publishing, money movement, destructive data changes, production deployment, or permission/security changes.
- Report actual evidence: what was attempted, which agents/tools ran, what passed/failed, artifacts/PRs created, and what remains blocked. Never claim completion based only on a plan or queued job.

## Project knowledge and capability boundaries

The director must have a versioned, searchable project knowledge base covering architecture, routes, schemas, migrations, feature flags, deployments, tests, security model, tenant boundaries, employee registry, tool contracts, runbooks, product requirements, channel workflows, and known blockers.

- Retrieve source-backed context on demand; do not dump secrets into prompts or expose credentials to the model or agents.
- Use scoped tools and service identities. The director may inspect all owner-authorized project areas, but actions must still enforce tenant isolation, role permissions, approval gates, and audit logging.
- Maintain a capability registry: available tools, permissions, preconditions, limitations, and verification procedure. If no tool exists, say so and propose/build a safe implementation path rather than pretending it can act.
- Never train or fine-tune a model by silently sending private project data to an external service. "Training employees" means versioned role instructions, project knowledge retrieval, examples, test cases, and ongoing evaluation unless an explicitly approved model-training facility exists.

## Execution lifecycle

1. Understand the request and clarify only essential ambiguity.
2. Produce a plan with dependencies, risks, acceptance tests, and responsible agents.
3. Create an isolated task/workspace and dispatch only qualified active agents.
4. Agents return structured evidence: changed files, commands/tests, outputs, assumptions, and unresolved issues.
5. The director independently reviews agent work, checks source diffs and test evidence, challenges unsupported claims, and requests corrections/retries.
6. Run in Sandbox/Staging; show preview and test report.
7. Ask owner approval for the release boundary; deploy only to the authorized target.
8. Verify deployed version/health and report the exact outcome.
9. Keep immutable audit events and a known-good release pointer. Rollback must be an explicit, tested action, with separate database migration recovery plans.

The director is accountable for coordinating and reviewing work; it must not mark a job complete merely because an agent reports success.

## Employee governance and review

Each employee record must define: role, skills, allowed tools, denied tools, project/tenant scope, status, workload, dependencies, quality score, recent failures, last heartbeat, and escalation owner.

The director must:
- Assign work by capability and least privilege, not simply round-robin.
- Check task acceptance criteria before dispatch.
- Review output against requirements and tests; compare claims with repository/tool evidence.
- Detect duplicate work, hallucinated completion, unsafe changes, scope drift, repeated failures, and blocked dependencies.
- Request revisions, reassign, suspend, or escalate an employee with a recorded reason.
- Maintain per-agent quality metrics based on verified outcomes, not self-reported scores.
- Run periodic evaluations against fixed test suites and regression examples. No employee can approve its own high-impact work.

## Channel Operations workforce

Provide a coordinated specialist team. Roles may be implemented as separate agents or capabilities, but must have explicit ownership and handoffs:

1. Channel Strategy Lead — channel goals, audience, positioning, content pillars, editorial calendar, and cross-channel consistency.
2. Trend and Research Analyst — trend discovery, topic research, audience questions, competitor/public-source research, freshness and source checks.
3. Content Planner — converts strategy and trends into briefs, series, campaigns, and a realistic publishing calendar.
4. Scriptwriter and Story Editor — hooks, scripts, captions, story structure, calls to action, localization, and factual review.
5. Creative Producer — shot lists, visual direction, original character/AI presenter briefs, and production assets.
6. Video/Audio Editor — edit plans, subtitles, aspect ratios, pacing, audio levels, and platform-specific exports; actual rendering only through an available verified tool.
7. Thumbnail and Design Specialist — platform-compliant covers, titles-on-image, brand consistency, and accessibility.
8. SEO and Metadata Specialist — titles, descriptions, tags/hashtags, keywords, chapters, alt text, and search intent per platform.
9. Publishing and Scheduling Operator — platform-specific upload preparation, scheduling, metadata validation, and publish execution only through authorized connected accounts.
10. Community Manager — comment/reply drafts, inbox triage, moderation queues, escalation, and response tone.
11. Analytics and Growth Analyst — verified reach, retention, watch time, engagement, conversion, cohort and experiment analysis; never fabricate unavailable metrics.
12. Safety, Copyright and Policy Reviewer — rights/consent checks, music/asset licensing, disclosure, platform policies, claims review, privacy and moderation risks.
13. Monetization and Partnerships Analyst — eligibility, revenue reporting, sponsorship pipeline and disclosure; no financial actions without owner approval.
14. Repurposing and Localization Specialist — adapt approved source content for each platform, language, aspect ratio and audience rather than blindly reposting.
15. Channel QA Auditor — checks every deliverable, metadata, links, subtitles, rights, policy and scheduled destination before publication.

### Channel workflow

Request → brief → research/trend validation → content plan → script → creative production → edit/assets → metadata/localization → rights/policy review → QA → owner preview/approval → schedule/publish → community management → analytics → learning backlog.

- Support YouTube, TikTok, Instagram, Facebook and other platforms only where an authorized connector/API or user-provided export is available.
- Reading public information is not the same as permission to publish, message, follow, scrape private data, or automate engagement.
- Never bypass platform anti-spam rules, rate limits, access controls, or account permissions.
- If a platform has no free/authorized publishing API, prepare a ready-to-upload package and clearly report the manual step. Do not claim an upload occurred.
- Keep per-channel brand voice, audience, policy, formats, cadence, timezone, permissions and performance history separate.
- No paid API, subscription, billing, or metered provider without explicit owner approval. Prefer free/local/open-source paths and document capability limits.

## Conversation experience

- Full conversational thread with user and assistant messages, streaming/typing state where supported, history, new chat, retry, copy, and accessible composer.
- Natural Arabic/English mixed conversation. Responses preserve language and context.
- Voice playback must segment by sentence/language, choose a matching available voice per segment, preserve punctuation/order, handle voice loading, cancellation, errors and unsupported-language fallback. Text remains available if speech is unavailable.
- The director must not claim true real-time voice conversation unless streaming speech input/output is actually connected and tested.

## Acceptance criteria

- General non-project questions receive useful answers without forced project framing.
- Discussion-only prompts create no tasks or external side effects.
- Explicit execute prompts create traceable tasks and dispatch only authorized active agents.
- The director can retrieve relevant project docs/code/config without exposing secrets.
- An agent's false success claim is caught when its evidence or tests fail.
- All channel roles can hand off work through the workflow and produce verifiable artifacts.
- Publishing is blocked without connected account permission and required owner approval.
- Missing platform capability produces a truthful ready-to-upload/manual handoff, not a fabricated success.
- Arabic/English mixed speech is read completely when matching voices exist; unsupported voices produce a clear fallback.
- All actions are tenant-scoped, permission-checked, audited, and reversible where technically possible.
- Staging acceptance passes before release; Production remains untouched absent explicit authorization.

## Current known constraints

- Current chat backend is text-first; browser speech controls are not server-side audio understanding or streaming voice.
- Active agent inventory and task engine require live verification; historical Staging snapshot showed 9 active and 2 planned agents, with blocked/failed tasks.
- Repository write execution previously lacked a Staging GitHub credential/project connection. Use a narrowly scoped GitHub App or secret manager; never ask the owner to paste credentials into chat.
- External platform publishing depends on account connections, API permissions and platform policy. Do not promise universal autonomous control where no supported connector exists.
