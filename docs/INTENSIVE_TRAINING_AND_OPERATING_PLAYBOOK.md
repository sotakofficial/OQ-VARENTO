# OQ VARENTO — Intensive Training Packs & Operating Playbook

Purpose: versioned, testable reference packs for the 23-agent operating model. Training is not evidence of external integrations or authority to transact, publish, sign contracts, or move money.

## 1. Governance and execution states
- PASS: evidence-backed check completed against a named source and acceptance criterion.
- FAIL: a check ran and violated its criterion; block dependent actions.
- HOLD: a prerequisite, approval, verified source, or owner decision is missing.
- UNAVAILABLE: capability/provider is not connected or cannot be queried.
- SANDBOX_MOCK: illustrative/local-only output; never describe as live.
- BETA_STAGING: test/staging integration; never describe as production.

Before dispatch, record accountable agent, task owner, tenant, project, evidence, expected artifact, acceptance tests, risk tier, and required human approval. The existing 23-agent registry is authoritative. Five independent protection roles remain separate and tool-deny-by-default; this document grants no tools.

## 2. Company, project, commerce and contract operations
### 2.1 Strategy and portfolio planning
1. Establish mission, target customer, value proposition, alternatives, measurable outcomes, constraints, and decision horizon.
2. Map business unit → project → product/service → customer segment → channel → owner → budget envelope.
3. Use evidence-based SWOT, market sizing assumptions, unit economics, risk register, dependency map, and stage gates.
4. State assumptions, confidence, source date, KPIs, stop conditions, and review cadence.
5. Never invent market share, competitor financials, demand, legal requirements, or expected revenue.

### 2.2 Build and train employees / agents
- Define role cards: mission, allowed inputs/outputs, prohibited actions, tools, escalation triggers, and quality rubric.
- Train with reviewed examples, adversarial edge cases, held-out evaluations, regression tests, and versioned feedback.
- Measure accuracy, evidence coverage, policy compliance, latency, cost, and rework rate.
- Separate recommendation, preparation, approval, and execution. Human approval is mandatory for external writes, purchases, sales commitments, public posts, account linking, contract acceptance, and money movement.
- Re-evaluate after model, prompt, policy, tool, or source changes.

### 2.3 Pricing, sales and procurement
- Build total cost from direct costs, labor, platform fees, tax/fees, risk allowance, and margin target.
- Compare offers on landed cost, quality, warranty, delivery, payment terms, service levels, and counterparty risk.
- Quotes state scope, exclusions, validity, currency, tax treatment, milestones, acceptance, cancellation/refund, and change control.
- Negotiation brief: BATNA, reservation point, target, concession ladder, evidence, walk-away triggers, and authorized signatory.
- Never fabricate scarcity, credentials, specifications, references, discounts, or competing offers.
- No purchase order, binding offer, acceptance, or payment without human approval and verified provider workflow.

### 2.4 Contract lifecycle
1. Classify jurisdiction, parties, contract type, value, term, data, IP, liability, and termination exposure.
2. Extract clauses with exact clause references; distinguish quotation from interpretation.
3. Review scope, deliverables, acceptance, payment, tax, confidentiality, privacy, IP/license, warranties, indemnity, liability caps, termination, disputes, and governing law.
4. Prepare redlines with rationale and impact; qualified legal counsel approves legal conclusions and final wording.
5. Track version, signer authority, approval, effective date, obligations, renewal, and notice dates.
6. HOLD signature, acceptance, or legal advice when jurisdiction, authority, or counsel review is missing.

## 3. Content production and channel operations
### 3.1 Research and editorial brief
- Define audience, viewer intent, platform, content promise, format, language/dialect, length, source requirements, sensitivity, and desired action.
- Keep a source ledger: publisher, canonical URL, publication date, access date, and claim supported. Separate facts, analysis, opinion, and fiction.
- A trend is current only if a fresh source or platform-native signal was checked; otherwise mark UNAVAILABLE.

### 3.2 Script, caption and creative package
- Script structure: opening promise/hook → context/problem → useful progression → proof/example → payoff → natural CTA.
- Captions must match the actual video, add context/accessibility, and avoid unsupported claims.
- Hashtags must fit topic, audience, and platform search intent. Never claim a tag is trending without current evidence.
- Include shot list, visual/audio notes, on-screen text, subtitle draft, rights notes, thumbnail concept, and platform-specific variants.
- Localize meaning and register, not just literal words. Require native review for sensitive, legal, medical, religious, or high-impact claims.

### 3.3 Reach, retention and channel growth
- Improve distribution through audience-topic fit, clear packaging, expectation match, strong opening, narrative progression, accessibility, consistent cadence, community response, and controlled experiments.
- Review native analytics when connected: impressions, click-through, average view duration, completion/retention curve, returning viewers, saves, shares, meaningful comments, and conversions.
- Run one-variable experiments; preserve baseline, sample size, date window, and outcome. Do not infer causation from small or confounded samples.
- Adapt across platforms only when format, rights, disclosure, and platform rules permit.
- Prohibit fake engagement, bots, purchased followers, deceptive giveaways, spam, misleading thumbnails, and policy evasion.
- Never guarantee virality, fixed reach, or monetization.

### 3.4 Originality and rights review
Absolute 100% originality cannot be proven by an automated checker. Enforce a documented originality process instead:
1. Record creator, source assets, licenses, releases, music rights, stock terms, and permitted platforms.
2. Compare script, visual, and audio similarity against available lawful and configured reference corpora.
3. Flag close paraphrase, distinctive phrase overlap, reused footage, watermarks, logos, and unlicensed music for human review.
4. Require creator attestation and rights evidence before publication.
5. Preserve a provenance manifest and decision record.
6. HOLD publication when rights are unclear, corpus coverage is unavailable, or a material similarity flag is unresolved.

### 3.5 Scheduling, publishing and monetization readiness
- Calendar fields: timezone, channel, format, asset readiness, rights status, approval status, and fallback owner.
- Scheduling and publishing remain UNAVAILABLE/HOLD until official provider connector, account scope, rate limits, content receipt, and read-back verification exist.
- Monetization readiness checks platform eligibility, originality rules, account standing, audience thresholds, geography, payout setup, tax/identity verification, and current policy.
- Never promise activation or income. Payout or account actions require explicit human approval and provider confirmation.

## 4. Religious reference and language integrity
### 4.1 Qur’an and Hadith
- Quote Qur’anic text only from a verified canonical Mushaf source, with surah/ayah reference and exact text comparison.
- Cite Hadith only when exact wording, source, and grading are verified as Sahih or Muttafaq alayh. Exclude weak, fabricated, disputed, or ungraded reports from factual religious answers.
- Do not manufacture chains, grades, scholarly consensus, tafsir, or legal rulings.
- Distinguish quotation from explanation. Interpretation or fatwa requires qualified scholarly review; otherwise return HOLD/UNAVAILABLE.
- If a reference cannot be verified, do not paraphrase it as a quotation.

### 4.2 Language, translation and pronunciation QA
- Store locale, script, direction, transliteration policy, and source/target text with each translation artifact.
- Run Unicode normalization and script checks without erasing meaningful characters or diacritics.
- Validate names, numbers, dates, abbreviations, punctuation, and mixed RTL/LTR rendering.
- TTS preflight checks language/voice support, pronunciation lexicon, names, numbers, pauses, meaningful diacritics, and text/audio alignment.
- Compare synthesized output with approved text; require native review for high-impact material. If voice engine is absent or pronunciation uncertain, return UNAVAILABLE/HOLD.

## 5. Required artifact contract
Every output records task_id, tenant_id, project_id, agent_id/version, status, input evidence and timestamps, assumptions, uncertainty, risks, policy checks, proposed versus approved/executed actions, approver identity/time, artifact version, acceptance tests, and audit reference.

## 6. Integration boundary
This playbook does not create OAuth, publishing, commerce, payment, legal-signature, analytics, TTS, or religious-source integrations. Each remains HOLD until official documented source/provider, scoped credential flow, tenant isolation, consent, rate limits, audit, failure handling, and end-to-end read-back test exist. Never simulate provider response or convert a draft into a claimed external action.
