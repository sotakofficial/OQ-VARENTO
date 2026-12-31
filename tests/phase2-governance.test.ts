import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { VideoPipelineAdapter } from "../packages/video-studio/src/pipeline-adapter";
const brief = (overrides: Record<string, unknown> = {}) => ({
 id:"video-phase2",tenantId:"tenant-a",projectId:"project-a",topic:"معلومة تعليمية",audience:"الجمهور العام",language:"ar-EG" as const,
 durationSeconds:1800,voiceStyle:"HUMAN_NATURAL" as const,avatarDescription:"شخصية أصلية كرتونية",...overrides,
});
describe("Phase 2 governance and voice fallback",()=>{
 it("keeps the tenant birthdate write-once and audit_events append-only",async()=>{
  const sql=await readFile(new URL("../migrations/0035_phase2_write_once_birthdate_and_audit_events.sql",import.meta.url),"utf8");
  expect(sql).toContain("birthdate_value='2027-01-01'");
  expect(sql).toContain("trg_tenant_birthdate_approvals_no_update");
  expect(sql).toContain("trg_tenant_birthdate_approvals_no_delete");
  expect(sql).toContain("trg_audit_events_append_only_update");
  expect(sql).toContain("trg_audit_events_append_only_delete");
  expect(sql).not.toMatch(/created_at/i);
 });
 it("accepts long-form video without a fixed duration ceiling",async()=>{
  const result=await new VideoPipelineAdapter().run(brief({durationSeconds:1800,voiceLength:"LONG",orientation:"LANDSCAPE"}));
  expect(result.status).toBe("SANDBOX_MOCK");
  const voice=result.outputs.find(item=>item.stage==="VOICEOVER");
  expect(voice?.summary).toContain("Egyptian Arabic");
  expect(voice?.artifacts[0]?.content).toContain("اللهجة المصرية الطبيعية ar-EG");
  expect(voice?.artifacts[0]?.content).toContain("أفقي");
 });
 it("enters HOLD_EXPORT when all zero-cost voice fallbacks are unavailable",async()=>{
  const result=await new VideoPipelineAdapter().run(brief({availableFreeVoiceFallbacks:[]}));
  expect(result.status).toBe("HOLD_EXPORT");
  expect(result.blockedReasons).toContain("VOICE_FALLBACKS_EXHAUSTED_HOLD_EXPORT");
  const voice=result.outputs.find(item=>item.stage==="VOICEOVER");
  expect(voice?.status).toBe("HOLD_EXPORT");
  const manifest=voice?.artifacts.find(item=>item.kind==="hold-export-manifest");
  expect(manifest?.content).toContain('"paidProviderActivated":false');
  expect(manifest?.content).toContain('"externalPublication":false');
 });
 it("does not activate a paid or external voice provider",async()=>{
  await expect(new VideoPipelineAdapter().run(brief({requestedVoiceProvider:"unverified-provider"}))).rejects.toMatchObject({code:"PAID_OR_UNVERIFIED_PROVIDER_BLOCKED"});
 });
});
