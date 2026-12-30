# OQ VARENTO — Phase 3 Security, Training and Certification

## Security output boundary
- A shared Worker response boundary sanitizes JSON and text/HTML response bodies; `redactForOutput` and `safeErrorForOutput` protect structured reports, error summaries and HOLD_EXPORT artifacts. The short-lived JWT in successful owner/user login responses is the sole intentional transport exception, delivered only to that authenticated client for session establishment.
- Secret-bearing sources must be excluded upstream; redaction is defense in depth, not a substitute for vault isolation.
- Personal Director identity: `OQ VARENTO` only. Public owner label: `إدارة المنصة / المالك`. Internal owner label is available only after verified JWT and Step-up: `مختار — المدير العام المالك`.
- Employee display names are presentation-only and approved; employee IDs, role metadata and empty direct-tool grants are unchanged.

## Training and certification
- Twenty-five sector definitions include official source candidates. All source evidence defaults to `UNVERIFIED` until independently checked.
- D1 migration 0036 adds a tenant-composite-key queue. The runtime API requires a verified JWT tenant context and sandbox flag for every operation.
- Allowed lifecycle: `DRAFT -> IN_GATE -> CERTIFIED | RETRY`; an expired or newly invalidated `CERTIFIED` item may move to `RETRY`, then `RETRY -> DRAFT` begins a fresh gate cycle.
- Certification requires a verified source, two independent PASS reviews, an adversarial PASS, a passed intentional-error suite, and a future expiry timestamp.
- Transition metadata is appended to `audit_events` without source text or sensitive values. Migration 0035 append-only protections remain intact.
- Expiry and newly detected official-source developments move a certified item to \`RETRY\`; a fresh \`DRAFT -> IN_GATE\` cycle is required. No automatic external source retrieval is enabled.

## Restricted development radar
- Official-domain allowlist and per-domain/per-tenant request ceilings are defined for a future isolated sandbox.
- Network retrieval is disabled; rate limits are declarative controls only until an owner-authorized implementation is separately reviewed.
- Publishing, account creation, mentions, group participation, buying, selling, provider activation and monetization remain `HOLD / UNAVAILABLE`.
