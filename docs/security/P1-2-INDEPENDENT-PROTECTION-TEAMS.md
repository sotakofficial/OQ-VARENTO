# P1-2 — Independent Protection Teams

Status: isolated code and authorization contract on the PR branch; no deployment or live permissions were provisioned.

## Identity and isolation

The five protection teams use dedicated SEC-* principals and are not employee registry entries. Every authorization requires all three scope keys: tenant_id, project_id, and employee_agent_id. The scope employee-agent key must equal the dedicated protection principal. Missing or mismatched scope fails closed.

The operational registry packages/agents/src/registry-23.ts remains unchanged and continues to contain EMP-001 through EMP-023. EMP-023 remains the Autonomous Security and Vulnerability Patcher; it is not any of the five independent protection teams.

## Permission matrix

| Independent team | Dedicated principal | Allowed capabilities | Environment boundary | Explicit restrictions |
|---|---|---|---|---|
| DLP & Secrets Guard | SEC-DLP-001 | dlp:scan:ephemeral, dlp:redact:evidence | Local, Staging, Production (scan/redaction only) | No secret-value retrieval/export; persisted evidence must be redacted |
| Compliance & Config Auditor | SEC-COMPLIANCE-001 | compliance:config:read, compliance:evidence:read, compliance:report:write | Local, Staging, Production (read-only source/config) | No direct production modification, remediation, or deployment; report writing only |
| Red Team | SEC-REDTEAM-001 | redteam:eval:run, redteam:eval:read | Eval Sandbox only | No production routes, credentials, customer data, or deployment |
| Escalation & Kill-Switch Officer | SEC-ESCALATION-001 | incident:escalate, kill-switch:activate:scoped | Staging and Eval Sandbox in this phase | Independent identity; scoped non-production activation only; no production configuration or billing |
| Honeypot Telemetry | SEC-HONEYPOT-001 | honeypot:evidence:append, honeypot:evidence:verify | Staging and Eval Sandbox | Append-only interface; SHA-256 hash chain; no update/delete API |

## Separation-of-duties invariants

- Capability sets are pairwise disjoint; no protection team can borrow another team's capability.
- Protection principals are separate from EMP-001..EMP-023 and from owner identities.
- Global forbidden capabilities include secret export, credential grants, owner impersonation/signing, repository merge, production deploy/write, billing mutation, wallet withdrawal, and tool escalation.
- Red Team authorization is rejected outside EVAL_SANDBOX.
- Compliance has no write capability for configuration or production resources.
- Kill-switch activation is restricted to scoped non-production environments in this phase. Production emergency-control activation is not provisioned by this code.
- DLP uses ephemeral scan/redaction capabilities, not raw secret retrieval.

## Honeypot evidence integrity

The ledger hashes canonical, scope-bound evidence records with SHA-256. Each record includes a sequence number and the previous record hash. Verification checks the full chain, record hashes, scope, and contiguous sequence. The store adapter contract exposes only append(record, expectedPreviousHash) and scoped list(scope); implementations must enforce append-only persistence and compare-and-append semantics. Raw credentials/secrets must never be stored as evidence; only a digest or redacted summary is accepted.

## Test coverage

tests/security/protection-teams.test.ts covers five unique principals, pairwise-disjoint capabilities, preserved 23-employee registry, EMP-023 independence, denied cross-team borrowing, denied production write, Red Team sandbox isolation, triple-scope validation, actor/scope binding, and Honeypot SHA-256 chain verification/tamper detection.

## Operational boundary

This package defines authorization contracts and a storage adapter interface. It does not provision identities, bind Cloudflare credentials, change live policies, modify D1, deploy, or activate a production kill switch. A concrete persistent append-only store and identity provider integration remain separate integration work.
