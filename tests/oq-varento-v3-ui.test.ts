import { readFile } from "node:fs/promises";
import { getAllEmployeePersonaInstructions, isStrictPersonaContext, selectMessageReaction, sanitizePersonaReply } from "../packages/agents/src/persona-policy";
import { EMPLOYEE_REGISTRY } from "../packages/agents/src/registry-23";
import { PROTECTION_ROLE_REGISTRY } from "../packages/agents/src/protection-registry";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFile(new URL(path, import.meta.url), "utf8");

describe("OQ VARENTO v3 surface boundaries", () => {
  it("keeps the mobile user chat clean and moves navigation/settings into a closed V drawer", async () => {
    const app = await read("../apps/mobile-user/App.tsx");
    const chat = await read("../apps/mobile-user/components/OqVarentoChatPanel.tsx");
    expect(app).toContain('const [drawerOpen, setDrawerOpen] = useState(false)');
    expect(app).toContain('accessibilityLabel="فتح الستارة"');
    expect(app).toContain('Canvas · مساحة العمل');
    expect(app).toContain('داكن / فاتح');
    expect(app).toContain('UI_LANGUAGE_OPTIONS.map');
    expect(app).toContain('resolveLocaleDirection(locale)');
    expect(app).toContain('إزالة العلامة — مقفلة حتى تأكيد استحقاق مدفوع من الخادم');
    expect(app).toContain('setTab(item.id); setDrawerOpen(false)');
    expect(app).toContain('allowSandbox: false');
    expect(chat).not.toContain('OQ VARENTO · {roleLabel}');
    expect(chat).toContain('auth.sendPersonalAssistantMessage');
    expect(chat).toContain('message.role === "assistant"');
    expect(chat).toContain('auth.submitMessageFeedback');
    expect(chat).toContain('speakText(message.id, message.text)');
    expect(chat).toContain('onFocus={() => setChatExpanded(true)}');
    expect(chat).toContain('auth.voiceProvider');
    expect(app).toContain('setDrawerOpen((open) => !open)');
  });

  it("keeps the mobile owner surface separate and its four governance destinations inside the drawer", async () => {
    const app = await read("../apps/mobile-admin/App.tsx");
    expect(app).toContain('translateShell(locale, "ownerPanel")');
    expect(app).toContain('translateShell(locale, "approvals")');
    expect(app).toContain('translateShell(locale, "killSwitch")');
    expect(app).toContain('translateShell(locale, "audit")');
    expect(app).toContain('await auth.verifyStepUp');
    expect(app).toContain('/api/v1/owner/kill-switch');
    expect(app).toContain('OWNER_API.auditLogs');
    expect(app).toContain('setTab(item.id); setDrawerOpen(false)');
    expect(app).not.toContain('OQ VARENTO · OWNER</Text>');
    const chat = await read("../apps/mobile-admin/components/OqVarentoChatPanel.tsx");
    expect(chat).toContain("sanitizePersonaReply(result.data.assistantReply, content)");
    expect(chat).toContain('auth.submitMessageFeedback');
    expect(chat).toContain('m.role==="assistant"');
    expect(chat).toContain('onFocus={() => setChatExpanded(true)}');
    expect(chat).toContain('auth.voiceProvider');
    expect(app).toContain('setDrawerOpen((open) => !open)');
    expect(app).toContain('EMPLOYEE_REGISTRY');
    expect(app).toContain('PROTECTION_ROLE_REGISTRY');
    expect(app).toContain('استعادة المدير التنفيذي');
    expect(app).toContain('استعادة المنصة');
    expect(app).toContain('تحديث حالة نقطة الأمان');
    expect(app).toContain('translateShell(locale, "agents")');
    expect(app).toContain('disabled');
    expect(app).toContain('employee.specialty');
    expect(app).toContain('HITL · Sandbox فقط');
    expect(app).toContain('HOLD · متوقف بأمان');
  });
  it("wires web assistant-only feedback, voice provider hooks, and a real toggle drawer without inventing a feedback endpoint", async () => {
    const webUser = await read("../cloudflare/user-workspace-enhancements.js");
    const webOwner = await read("../cloudflare/worker-staging.js");
    const p0Router = await read("../cloudflare/src/routes/p0-router.ts");
    expect(webOwner).toContain("في 401 أو 403 أو HOLD أو Kill Switch");
    expect(p0Router).toContain("في 401 أو 403 أو HOLD أو Kill Switch");
    expect(webUser).toContain("oqv:assistant-feedback:v1");
    expect(webUser).toContain("oqUserLiveVoice");
    expect(webUser).toContain("provider.startLive");
    expect(webUser).toContain("layer.hidden=!layer.hidden");
    expect(webUser).toContain("priorListen.remove()");
    expect(webOwner).toContain("data.assistant_message_id");
    expect(webUser).toContain("SpeechRecognition");
    expect(webOwner).toContain("oqv:owner-assistant-feedback:v1");
    expect(webOwner).toContain("ownerLiveVoice");
    expect(webOwner).toContain("provider.startLive");
    expect(webOwner).toContain("oqProviderBound");
    expect(webOwner).toContain("role==='assistant'?'assistant':'system'");
    expect(webOwner).toContain("Kill Switch · Gate 5");
    expect(webOwner).toContain("استعادة المدير التنفيذي — بانتظار ربط خادم");
    expect(webOwner).toContain("استعادة المنصة — بانتظار ربط خادم");
    expect(webOwner).toContain("آخر نقطة أمان موثّقة: غير متاحة");
    expect(webOwner).toContain("الموظفون / الوكلاء");
    expect(webOwner).toContain("ceoRollback.disabled=true");
    expect(webOwner).toContain("platformRollback.disabled=true");
    expect(webOwner).not.toContain("/api/v1/owner/message-feedback");
    expect(webOwner).not.toContain("/api/v1/user/message-feedback");
  });

  // OQ-VARENTO is a public repository: owner-only architecture artifacts must not be committed or served as static assets.
  it("keeps owner architecture and repository portfolio documents out of public and user-facing surfaces", async () => {
    const userApp = await read("../apps/mobile-user/App.tsx");
    const userChat = await read("../apps/mobile-user/components/OqVarentoChatPanel.tsx");
    const userWeb = await read("../cloudflare/user-workspace-enhancements.js");
    const worker = await read("../cloudflare/worker-staging.js");
    const ownerMapPath = new URL("../docs/OWNER_CEO_PROJECT_MAP.md", import.meta.url);
    const ownerPortfolioPath = new URL("../docs/OWNER_REPOS_PORTFOLIO.md", import.meta.url);

    await expect(readFile(ownerMapPath, "utf8")).rejects.toMatchObject({ code: "ENOENT" });
    await expect(readFile(ownerPortfolioPath, "utf8")).rejects.toMatchObject({ code: "ENOENT" });

    for (const surface of [userApp, userChat, userWeb]) {
      expect(surface).not.toContain("OWNER_CEO_PROJECT_MAP.md");
      expect(surface).not.toContain("OWNER_REPOS_PORTFOLIO.md");
      expect(surface).not.toContain("SEC-DLP-001");
      expect(surface).not.toContain("EMP-023");
    }
    expect(worker).not.toContain("OWNER_CEO_PROJECT_MAP.md");
    expect(worker).not.toContain("OWNER_REPOS_PORTFOLIO.md");
    expect(worker).not.toContain("/api/v1/user/project-map");
  });

  it("declares all five owner governance routes under the protected owner namespace", async () => {
    const contracts = await read("../packages/sdk/src/api-contracts.ts");
    const router = await read("../cloudflare/src/routes/p0-router.ts");
    for (const path of ["/api/v1/owner/rollback/ceo", "/api/v1/owner/rollback/platform", "/api/v1/owner/safety-checkpoint", "/api/v1/owner/project-map"]) expect(contracts).toContain(path);
    expect(contracts).toContain("/api/v1/owner/agents/");
    expect(router).toContain("ownerGovernanceRoute");
    expect(router).toContain("NO_VERIFIED_CEO_RESTORE_SOURCE");
    expect(router).toContain("NO_VERIFIED_PLATFORM_RESTORE_SOURCE");
    expect(router).toContain("NO_DURABLE_AGENT_SCOPE_STORE");
    expect(router).toContain("PRIVATE_SOURCE_NOT_CONFIGURED");
    expect(router).toContain("appendP0GateAudit");
  });
  it("applies shared Egyptian persona and strict security mode to all 23 agents", () => {
    const instructions = getAllEmployeePersonaInstructions();
    expect(Object.keys(instructions)).toHaveLength(23);
    expect(EMPLOYEE_REGISTRY).toHaveLength(23);
    expect(PROTECTION_ROLE_REGISTRY).toHaveLength(5);
    expect(PROTECTION_ROLE_REGISTRY.every((role) => role.allowedTools.length === 0)).toBe(true);
    expect(Object.values(instructions).every((value) => value.includes("لهجة مصرية طبيعية راقية وودودة"))).toBe(true);
    expect(selectMessageReaction("تمام، موافق على الخطة")).toBe("🤝");
    expect(selectMessageReaction("هههه ممتاز 😂")).toBe("😂");
    expect(selectMessageReaction("نجح الاختبار، شكرًا")).toBe("✨");
    for (const context of ["401 unauthorized", "403 forbidden", "HOLD", "Kill Switch", "Step-up", "tenant_mismatch"]) {
      expect(isStrictPersonaContext(context)).toBe(true);
      expect(selectMessageReaction(context)).toBeNull();
      expect(sanitizePersonaReply("تم التنفيذ 😂✨ هههه", context)).toBe("تم التنفيذ");
    }
    expect(Object.values(instructions).join(" ")).not.toMatch(/mcp__|sandbox:\/\/|github_pat_|Bearer [A-Za-z0-9._-]{20,}/i);
  });
});
