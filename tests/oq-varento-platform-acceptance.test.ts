import {describe,expect,it} from "vitest";
import {readFile} from "node:fs/promises";
import {EMPLOYEE_REGISTRY} from "../packages/agents/src/registry-23";
import {PROTECTION_ROLE_REGISTRY} from "../packages/agents/src/protection-registry";
import {isStrictPersonaContext,selectMessageReaction,sanitizePersonaReply} from "../packages/agents/src/persona-policy";
import {INTEGRATION_HOLD_MATRIX} from "../packages/agents/src/playbooks";
const read=(path:string)=>readFile(new URL(path,import.meta.url),"utf8");
describe("OQ VARENTO cross-surface acceptance boundaries",()=>{
 it("checks the four user/owner web and mobile surfaces for real chat, logo, navigation and interactive controls",async()=>{
  const [userMobile,ownerMobile,userWeb,ownerWeb,userChat,ownerChat]=await Promise.all([
   read("../apps/mobile-user/App.tsx"),read("../apps/mobile-admin/App.tsx"),read("../cloudflare/user-workspace-enhancements.js"),read("../cloudflare/worker-staging.js"),
   read("../apps/mobile-user/components/OqVarentoChatPanel.tsx"),read("../apps/mobile-admin/components/OqVarentoChatPanel.tsx")
  ]);
  expect(userMobile).toContain('require("./assets/icon.png")');expect(ownerMobile).toContain('require("./assets/icon.png")');
  expect(userMobile).toContain("setDrawerOpen");expect(ownerMobile).toContain("setDrawerOpen");
  expect(userMobile.match(/<Pressable/g)?.length??0).toBeGreaterThan(5);expect(ownerMobile.match(/<Pressable/g)?.length??0).toBeGreaterThan(10);
  expect(userWeb).toContain("oq-v3-logo");expect(userWeb).toContain("oq-v3-drawer-layer");
  expect(ownerWeb).toContain("oq-v3-owner-logo");expect(ownerWeb).toContain("oq-v3-owner-drawer-layer");
  expect(ownerWeb.match(/document\.createElement\('button'\)/g)?.length??0).toBeGreaterThan(5);
  expect(userChat).toContain("auth.sendPersonalAssistantMessage");expect(ownerChat).toContain("auth.request");expect(ownerChat).toContain("OWNER_API.ceoChat");
 });
 it("checks the 23-agent roster, independent protection roles and no automatic protection grants",()=>{
  expect(EMPLOYEE_REGISTRY).toHaveLength(23);expect(new Set(EMPLOYEE_REGISTRY.map(agent=>agent.code)).size).toBe(23);
  expect(PROTECTION_ROLE_REGISTRY).toHaveLength(5);expect(PROTECTION_ROLE_REGISTRY.every(role=>role.allowedTools.length===0)).toBe(true);
 });
 it("checks Bearer, tenant, Gate 5 and append-only owner governance boundaries",async()=>{
  const [router,contracts]=await Promise.all([read("../cloudflare/src/routes/p0-router.ts"),read("../packages/sdk/src/api-contracts.ts")]);
  expect(router).toContain("Bearer");expect(router).toContain("tenant_mismatch");expect(router).toContain("appendP0GateAudit");
  expect(router).toContain("assertFreshOwnerStepUp");expect(router).toContain("evaluateP0TrainingGates");
  expect(contracts).toContain("/api/v1/owner/");expect(contracts).toContain("stepUp");
 });
 it("checks channels and PWA manifest/service-worker/install affordances, while keeping real device installation in HOLD",async()=>{
  const [worker,contracts]=await Promise.all([read("../cloudflare/worker-staging.js"),read("../packages/sdk/src/api-contracts.ts")]);
  expect(contracts).toContain("/api/v1/user/channels/audit");
  expect(worker).toContain("/manifest.webmanifest");expect(worker).toContain("/sw.js");expect(worker).toContain("/owner/sw.js");
  expect(worker).toContain("beforeinstallprompt");expect(worker).toContain("serviceWorker.register");
  expect(INTEGRATION_HOLD_MATRIX.some(item=>item.key==="pwa_device_install_e2e"&&item.status==="HOLD")).toBe(true);
 });
 it("enforces zero-reaction strict mode for 401/403/HOLD/tenant mismatch/Kill Switch/Step-up",()=>{
  for(const context of ["401","403","HOLD","tenant_mismatch","Kill Switch","Step-up"]){
   expect(isStrictPersonaContext(context)).toBe(true);expect(selectMessageReaction(context)).toBeNull();
   expect(sanitizePersonaReply("تم التنفيذ 😂✨ هههه",context)).toBe("تم التنفيذ");
  }
 });
});
