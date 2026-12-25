# Core requirements and acceptance criteria

This is the initial traceability baseline. Expand it as implementation decisions are verified.

| ID | Requirement | Acceptance evidence |
|---|---|---|
| ID-01 | Secure registration, login, logout, and session expiry | Automated auth tests; expired/revoked sessions rejected |
| AUTH-01 | Server-side role and permission enforcement | Negative tests prove unauthorized actions are denied |
| TEN-01 | Strict tenant/user/project isolation | Cross-tenant and IDOR tests return no foreign data |
| PM-01 | Personal AI manager is the primary user interface | Authenticated user can create and inspect a conversation |
| SM-01 | System AI manager is distinct from personal manager | Separate role/policy boundary and audit events |
| AG-01 | Specialized agents have explicit capabilities and tool grants | Agent cannot invoke an ungranted tool |
| TASK-01 | Tasks support assignment, status, retry, and execution history | Lifecycle integration tests |
| OWNER-01 | Owner console exposes platform operations securely | Owner-only endpoints reject normal users |
| SAN-01 | Staging is isolated from production | Staging writes cannot mutate production records |
| APP-01 | User can review proposed changes before promotion | Promotion blocked until required checks and approval |
| AUD-01 | Privileged actions are auditable | Actor, action, target, timestamp, and outcome recorded |
| WAL-01 | Wallet uses a ledger rather than mutable balance-only records | Ledger reconciliation and idempotency tests |
| PAY-01 | Payment events are verified and idempotent | Duplicate/invalid callback tests |
| PRIV-01 | Retention, export, and deletion policies are explicit | Documented flows and tests for each supported operation |
| SAFE-01 | Reports and moderation actions are tracked | Report lifecycle and escalation tests |
| OPS-01 | Deployments are tested and observable | CI checks, staging smoke test, release evidence |

## Product experience

- Responsive web application designed for phone and desktop.
- Installable PWA where supported; no app-store publication requirement.
- Arabic RTL and English-ready localization.
- Approved dark visual system with gold primary accent and cyan AI accent.
- Free tier retains OQ VARENTO branding. Paid entitlements may remove/customize branding only after verified payment and rights checks.
- AI video creation and original character animation are planned premium differentiators; they are not considered implemented until tested end-to-end.

## Constraints

- Free-first infrastructure and dependencies.
- No paid API or subscription commitment without explicit approval.
- No deployment before test completion and staging review.
- Do not claim Google indexing until verified with public URLs and Search Console or equivalent evidence.
