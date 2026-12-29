import { describe,expect,it } from "vitest";
import { EMPLOYEE_REGISTRY } from "../packages/agents/src/registry-23";
import { PROTECTION_ROLE_REGISTRY } from "../packages/agents/src/protection-registry";
import { PLAYBOOK_PACKS,validatePlaybookRegistry,CONTENT_GROWTH_BLUEPRINT,validateAgentBlueprint,evaluateSandboxPromotion,ventureProjectTemplate,marketingCampaignTemplate,REQUIRED_AGENT_TEMPLATE_FIELDS,REQUIRED_DOCUMENT_FIELDS,validateRequiredFields,intensiveCurriculumUnits,INTEGRATION_HOLD_MATRIX } from "../packages/agents/src/playbooks";
describe("playbook exports, agent blueprint and sandbox governance",()=>{
 it("exports all requested specialist packs with unique IDs and fail-closed defaults",()=>{
  expect(PLAYBOOK_PACKS.length).toBeGreaterThanOrEqual(8);expect(validatePlaybookRegistry()).toEqual([]);
  expect(PLAYBOOK_PACKS.every(pack=>pack.defaultMode==="sandbox"&&pack.externalExecution===false)).toBe(true);
  expect(PLAYBOOK_PACKS.every(pack=>pack.checks.some(rule=>rule.required))).toBe(true);
 });
 it("retains 23 agents and five independent protection roles without protection grants",()=>{
  expect(EMPLOYEE_REGISTRY).toHaveLength(23);expect(PROTECTION_ROLE_REGISTRY).toHaveLength(5);
  expect(PROTECTION_ROLE_REGISTRY.every(role=>role.allowedTools.length===0)).toBe(true);
 });
 it("keeps new agent templates default-HOLD, sandbox-only and non-executable",()=>{
  const draft=REQUIRED_AGENT_TEMPLATE_FIELDS.reduce<Record<string,unknown>>((out,key)=>({...out,[key]:key==="allowedTools"?[]:key==="autoExecute"?false:key==="defaultMode"?"sandbox":key==="holdState"?"HOLD":"filled"}),{});
  expect(validateRequiredFields(draft,REQUIRED_AGENT_TEMPLATE_FIELDS)).toEqual([]);
  expect(validateAgentBlueprint(CONTENT_GROWTH_BLUEPRINT).valid).toBe(true);
  expect(validateAgentBlueprint(CONTENT_GROWTH_BLUEPRINT,"live",true).canPromoteToLive).toBe(false);
 });
 it("validates structured reports, plans, specifications and review packs",()=>{
  for(const fields of Object.values(REQUIRED_DOCUMENT_FIELDS))expect(validateRequiredFields({},fields)).toEqual([...fields]);
  expect(validateRequiredFields({title:"Report",owner:"QA"},["title","owner"])).toEqual([]);
  expect(ventureProjectTemplate.length).toBeGreaterThan(10);expect(marketingCampaignTemplate.length).toBeGreaterThan(8);
 });
 it("contains numbered deep curricula including originality, religious guard and TTS preflight",()=>{
  expect(intensiveCurriculumUnits.length).toBeGreaterThanOrEqual(20);
  expect(intensiveCurriculumUnits.map(unit=>unit.id)).toContain("23");
  expect(intensiveCurriculumUnits.some(unit=>unit.domain==="religious-reference")).toBe(true);
  expect(intensiveCurriculumUnits.some(unit=>unit.domain==="tts-preflight")).toBe(true);
 });
 it("never promotes drafts without approval, both gates, tenant match, quality and verified evidence",()=>{
  const base={tenantId:"tenant-a",draftTenantId:"tenant-a",explicitApproval:true,gateA:"PASS" as const,gateB:"PASS" as const,ownerRouteTouched:true,stepUpVerified:true,qualityScore:0.95,requiredChecksPassed:true,sandboxVariantsCompared:2,metricsVerified:true,externalDependencies:[]};
  expect(evaluateSandboxPromotion(base).canPromote).toBe(true);
  expect(evaluateSandboxPromotion({...base,gateA:"HOLD"}).status).toBe("HOLD");
  expect(evaluateSandboxPromotion({...base,explicitApproval:false}).canPromote).toBe(false);
  expect(evaluateSandboxPromotion({...base,tenantId:"tenant-b"}).reasons).toContain("TENANT_MISMATCH_DENY_403_HOLD");
  expect(evaluateSandboxPromotion({...base,stepUpVerified:false}).canPromote).toBe(false);
  expect(evaluateSandboxPromotion({...base,sandboxVariantsCompared:1}).canPromote).toBe(false);
  expect(evaluateSandboxPromotion({...base,metricsVerified:false}).canPromote).toBe(false);
  expect(evaluateSandboxPromotion({...base,externalDependencies:[{key:"oauth",state:"UNAVAILABLE",reason:"not connected"}]}).canPromote).toBe(false);
 });
 it("keeps external publishing, monetization, TTS and reference integrations explicitly held",()=>{
  expect(INTEGRATION_HOLD_MATRIX.some(item=>item.key==="external_channel_oauth"&&item.status==="UNAVAILABLE")).toBe(true);
  expect(INTEGRATION_HOLD_MATRIX.some(item=>item.key==="automatic_publication"&&item.status==="HOLD")).toBe(true);
  expect(INTEGRATION_HOLD_MATRIX.some(item=>item.key==="live_monetization_activation"&&item.status==="HOLD")).toBe(true);
  expect(INTEGRATION_HOLD_MATRIX.some(item=>item.key==="tts_provider"&&item.status==="UNAVAILABLE")).toBe(true);
 });
});
