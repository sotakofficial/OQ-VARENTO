import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { VideoPipelineAdapter } from "../packages/video-studio/src/pipeline-adapter";
import { redactForOutput, redactText, safeErrorForOutput, buildSafeHoldExport } from "../packages/security/src/secret-redaction";
import { EMPLOYEE_DISPLAY_NAMES, getEmployeeDisplayNameRecord } from "../packages/agents/src/employee-display-names";
import { TRAINING_SECTORS, TRAINING_EXECUTION_POLICY, TRAINING_RADAR_POLICY, validateTrainingQueueDraft, validateTrainingGateDecision } from "../packages/agents/src/training-certification";

describe("Phase 3 mandatory output redaction", () => {
  it("redacts common credential formats, JWTs, bearer values and private keys", () => {
    const raw = "ghp_abcdefghijklmnopqrstuvwxyz123456 AKIA1234567890ABCDEF Bearer abcdefghijklmnop1234 eyJabcdefgh.abcdefgh.abcdefgh";
    const result = redactText(raw);
    expect(result).not.toContain("ghp_"); expect(result).not.toContain("AKIA1234567890ABCDEF");
    expect(result).not.toContain("abcdefghijklmnop1234"); expect(result).not.toContain("eyJabcdefgh");
    expect(redactText("-----BEGIN PRIVATE KEY-----secret-data-----END PRIVATE KEY-----")).not.toContain("secret-data");
  });
  it("redacts secret-named object fields, internal paths and error messages", () => {
    const result = redactForOutput({ api_key: "value-secret", message: "failed at /home/runner/work/private/repo", nested: { access_token: "token-value" } });
    expect(JSON.stringify(result)).not.toContain("value-secret"); expect(JSON.stringify(result)).not.toContain("token-value");
    expect(JSON.stringify(result)).not.toContain("/home/runner/work");
    expect(safeErrorForOutput(new Error("Authorization: Bearer supersecretvalue123")).message).not.toContain("supersecretvalue123");
  });
  it("fails closed on HOLD_EXPORT payloads, including nested artifacts", () => {
    const out = buildSafeHoldExport({ title: "Build report", reason: "blocked", artifacts: [{ password: "pw123", text: "token=abc123456789012345" }], nextSafeAction: "/mnt/data/private.txt" });
    const serialized = JSON.stringify(out);
    expect(serialized).not.toContain("pw123"); expect(serialized).not.toContain("abc123456789012345");
    expect(serialized).not.toContain("/mnt/data");
    expect(out).toMatchObject({ status: "HOLD_EXPORT", externalExecution: "HOLD", secretValuesIncluded: false });
  });
});

describe("Phase 3 employee display approvals", () => {
  it("uses the 23 owner-approved display labels without changing immutable codes or grants", () => {
    expect(EMPLOYEE_DISPLAY_NAMES).toHaveLength(23);
    expect(EMPLOYEE_DISPLAY_NAMES.every(x => x.approvalStatus === "APPROVED")).toBe(true);
    expect(getEmployeeDisplayNameRecord("EMP-009").display_name).toBe("طارق");
    expect(EMPLOYEE_DISPLAY_NAMES.map(x => x.employeeCode)).toEqual(Array.from({length:23},(_,i)=>"EMP-"+String(i+1).padStart(3,"0")));
  });
});

describe("Phase 3 training queue and restricted radar", () => {
  it("defines all 25 sectors with official reference candidates and unverified-by-default execution", () => {
    expect(TRAINING_SECTORS).toHaveLength(25);
    expect(TRAINING_SECTORS.every(x => x.sourceNames.length > 0 && x.sourceRefs.length > 0)).toBe(true);
    expect(TRAINING_SECTORS.find(x => x.key === "content_channels")?.scopeNotes).toContain("anti-spam");
    expect(TRAINING_EXECUTION_POLICY).toMatchObject({ environment:"SANDBOX", sourceAccess:"READ_ONLY", networkFetchEnabled:false, externalSideEffects:"HOLD" });
    expect(TRAINING_RADAR_POLICY).toMatchObject({ enabled:false, networkFetch:"HOLD", mode:"ALLOWLIST_RATE_LIMIT_SANDBOX_HOLD" });
    expect(TRAINING_RADAR_POLICY.rateLimit.perTenantPerDay).toBe(20);
  });
  it("validates tenant-bound drafts and certification only after independent and adversarial passes", () => {
    expect(() => validateTrainingQueueDraft({id:"q1",tenantId:"t1",sectorKey:"strategy_governance",sourceRef:"https://www.iso.org/",sourceStatus:"UNVERIFIED",createdAt:"2026-12-30T00:00:00Z"})).not.toThrow();
    expect(() => validateTrainingQueueDraft({id:"q1",tenantId:"t1",sectorKey:"not_a_sector" as never,sourceRef:null,sourceStatus:"UNVERIFIED",createdAt:"2026-12-30T00:00:00Z"})).toThrow("TRAINING_QUEUE_DRAFT_INVALID");
    expect(() => validateTrainingQueueDraft({id:"q2",tenantId:"t1",sectorKey:"strategy_governance",sourceRef:"https://untrusted.invalid/path",sourceStatus:"UNVERIFIED",createdAt:"2026-12-30T00:00:00Z"})).toThrow("TRAINING_SOURCE_DOMAIN_NOT_ALLOWLISTED");
    const base = {tenantId:"t1",queueId:"q1",reviewerOne:"PASS" as const,reviewerTwo:"PASS" as const,adversarialReview:"PASS" as const,intentionalErrorSuitePassed:true,certificationExpiresAt:"2027-01-30T00:00:00Z",now:"2026-12-30T00:00:00Z"};
    expect(() => validateTrainingGateDecision({...base,to:"CERTIFIED"}, "UNVERIFIED")).toThrow("TRAINING_CERTIFICATION_GATE_FAILED");
    expect(() => validateTrainingGateDecision({...base,to:"CERTIFIED"}, "VERIFIED")).not.toThrow();
    expect(() => validateTrainingGateDecision({ ...base,to:"RETRY",reasonCode:"SECRET=do-not-log" }, "UNVERIFIED")).toThrow("TRAINING_RETRY_REASON_REQUIRED");
  });
});

describe("Phase 3 D1 migration acceptance", () => {
  it("executes migration 0036 against isolated SQLite tenants and verifies gated transitions/audit immutability", () => {
    const output = execFileSync("python3", ["tests/schema_migration_0036_test.py"], { encoding: "utf8" });
    expect(output).toContain("Phase 3 training queue migration acceptance checks passed.");
  });
});

describe("Phase 3 end-to-end output boundaries", () => {
  it("redacts generated video and HOLD_EXPORT artifacts before persistence/return", async () => {
    const result = await new VideoPipelineAdapter().run({
      id:"phase3-video",tenantId:"tenant-a",projectId:"project-a",topic:"lesson ghp_abcdefghijklmnopqrstuvwxyz123456",
      audience:"general audience",language:"ar-EG",durationSeconds:30,voiceStyle:"HUMAN_NATURAL",
      avatarDescription:"original character",availableFreeVoiceFallbacks:[],
    });
    expect(result.status).toBe("HOLD_EXPORT");
    expect(JSON.stringify(result)).not.toContain("ghp_");
  });
  it("installs the shared redaction boundary for every Worker JSON and string response", async () => {
    const source = await readFile(new URL("../cloudflare/worker-staging.js", import.meta.url), "utf8");
    expect(source).toContain("const Response = new Proxy(NativeResponse");
    expect(source).toContain("NativeResponse.json(safeRedactResponseValue(body), init)");
    expect(source).toContain("redactResponseText(args[0])");
  });
});
