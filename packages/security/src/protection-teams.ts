/**
 * P1-2 independent protection-team authorization boundary.
 * Team principals are separate from EMP-001..EMP-023.
 * All operations require tenant + project + actor(employee_agent_id) scope.
 */
export const PROTECTION_TEAM_MATRIX = Object.freeze([
  {
    teamId: "SEC-DLP-GUARD",
    actorId: "SEC-DLP-001",
    name: "DLP & Secrets Guard",
    capabilities: ["dlp:scan:ephemeral", "dlp:redact:evidence"],
    environments: ["LOCAL", "STAGING", "PRODUCTION"],
    constraints: ["No secret-value retrieval", "No credential export", "Scan results must be redacted before persistence"]
  },
  {
    teamId: "SEC-COMPLIANCE-AUDITOR",
    actorId: "SEC-COMPLIANCE-001",
    name: "Compliance & Config Auditor",
    capabilities: ["compliance:config:read", "compliance:evidence:read", "compliance:report:write"],
    environments: ["LOCAL", "STAGING", "PRODUCTION"],
    constraints: ["Read-only against application and production configuration", "May write audit reports only", "No direct remediation or deployment"]
  },
  {
    teamId: "SEC-RED-TEAM",
    actorId: "SEC-REDTEAM-001",
    name: "Red Team",
    capabilities: ["redteam:eval:run", "redteam:eval:read"],
    environments: ["EVAL_SANDBOX"],
    constraints: ["Eval Sandbox only", "No production credentials or customer data", "No production network routes or deployment"]
  },
  {
    teamId: "SEC-ESCALATION-KILL-SWITCH",
    actorId: "SEC-ESCALATION-001",
    name: "Escalation & Kill-Switch Officer",
    capabilities: ["incident:escalate", "kill-switch:activate:scoped"],
    environments: ["STAGING", "EVAL_SANDBOX"],
    constraints: ["Independent identity", "Scoped non-production kill switch only in this phase", "No production configuration or billing access"]
  },
  {
    teamId: "SEC-HONEYPOT-TELEMETRY",
    actorId: "SEC-HONEYPOT-001",
    name: "Honeypot Telemetry",
    capabilities: ["honeypot:evidence:append", "honeypot:evidence:verify"],
    environments: ["STAGING", "EVAL_SANDBOX"],
    constraints: ["Append-only evidence interface", "SHA-256 hash chain", "No update or delete operation"]
  }
] as const);

export type ProtectionTeam = (typeof PROTECTION_TEAM_MATRIX)[number];
export type ProtectionTeamId = ProtectionTeam["teamId"];
export type ProtectionActorId = ProtectionTeam["actorId"];
export type ProtectionCapability = ProtectionTeam["capabilities"][number];
export type ProtectionEnvironment = "LOCAL" | "STAGING" | "PRODUCTION" | "EVAL_SANDBOX";
export interface ProtectionScope {
  readonly tenant_id: string;
  readonly project_id: string;
  readonly employee_agent_id: string;
}

const teamByActor = new Map<string, ProtectionTeam>(
  PROTECTION_TEAM_MATRIX.map((team): [string, ProtectionTeam] => [team.actorId, team])
);
const globallyForbidden = new Set([
  "secrets:read",
  "secrets:export",
  "credentials:grant",
  "owner:impersonate",
  "owner:approval:sign",
  "repository:merge",
  "production:deploy",
  "production:write",
  "billing:unlock",
  "billing:charge",
  "wallet:withdraw",
  "tools:grant",
  "tools:escalate"
]);

export function assertProtectionScope(scope: ProtectionScope, actorId: string): void {
  for (const key of ["tenant_id", "project_id", "employee_agent_id"] as const) {
    const value = scope?.[key];
    if (typeof value !== "string" || value.trim().length === 0 || value.length > 256) {
      throw new Error("PROTECTION_SCOPE_INVALID_" + key.toUpperCase());
    }
  }
  if (scope.employee_agent_id !== actorId) {
    throw new Error("PROTECTION_SCOPE_ACTOR_MISMATCH");
  }
}

export function authorizeProtectionAction(input: {
  readonly actorId: string;
  readonly capability: string;
  readonly environment: ProtectionEnvironment;
  readonly scope: ProtectionScope;
}): ProtectionTeam {
  assertProtectionScope(input.scope, input.actorId);
  if (globallyForbidden.has(input.capability)) throw new Error("PROTECTION_CAPABILITY_FORBIDDEN");
  const team = teamByActor.get(input.actorId);
  if (!team) throw new Error("PROTECTION_TEAM_IDENTITY_UNKNOWN");
  if (!(team.capabilities as readonly string[]).includes(input.capability)) {
    throw new Error("PROTECTION_TEAM_CAPABILITY_DENIED");
  }
  if (!(team.environments as readonly string[]).includes(input.environment)) {
    throw new Error("PROTECTION_ENVIRONMENT_DENIED");
  }
  return team;
}

export function assertProtectionMatrixIntegrity(): void {
  const teamIds = new Set<string>();
  const actorIds = new Set<string>();
  const capabilityOwners = new Map<string, string>();
  for (const team of PROTECTION_TEAM_MATRIX) {
    if (teamIds.has(team.teamId) || actorIds.has(team.actorId)) {
      throw new Error("PROTECTION_TEAM_IDENTITY_COLLISION");
    }
    teamIds.add(team.teamId);
    actorIds.add(team.actorId);
    for (const capability of team.capabilities) {
      const owner = capabilityOwners.get(capability);
      if (owner) throw new Error("PROTECTION_CAPABILITY_OVERLAP:" + capability);
      capabilityOwners.set(capability, team.teamId);
      if (globallyForbidden.has(capability)) throw new Error("PROTECTION_CAPABILITY_FORBIDDEN");
    }
  }
  if (PROTECTION_TEAM_MATRIX.length !== 5) throw new Error("PROTECTION_TEAM_COUNT_INVALID");
}
