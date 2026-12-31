import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { resolveLocaleDirection, resolveUiLocale, translateShell, UI_LANGUAGE_OPTIONS } from "../packages/agents/src/locale-policy";
import { EMPLOYEE_REGISTRY } from "../packages/agents/src/registry-23";
import { PROTECTION_ROLE_REGISTRY } from "../packages/agents/src/protection-registry";
const read = (path: string) => readFile(new URL(path, import.meta.url), "utf8");
describe("OQ VARENTO locale, brand and operating playbooks", () => {
  it("resolves device and manual locales with direction", () => {
    expect(resolveUiLocale("auto", "ar-EG")).toBe("ar"); expect(resolveUiLocale("auto", "ur-PK")).toBe("ur");
    expect(resolveUiLocale("auto", "es-MX")).toBe("es"); expect(resolveUiLocale("auto", "xx-ZZ")).toBe("en");
    expect(resolveUiLocale("fr", "ar-EG")).toBe("fr"); expect(resolveLocaleDirection("ar")).toBe("rtl");
    expect(resolveLocaleDirection("ur")).toBe("rtl"); expect(resolveLocaleDirection("en")).toBe("ltr");
    expect(UI_LANGUAGE_OPTIONS.length).toBeGreaterThanOrEqual(12); expect(translateShell("en", "assistant")).toBe("AI Chat");
    expect(translateShell("es", "channels")).toBe("Canales");
  });
  it("uses bundled brand PNGs and verifies Docker copy context", async () => {
    const user = await read("../apps/mobile-user/App.tsx"); const owner = await read("../apps/mobile-admin/App.tsx");
    const userDocker = await read("../infra/docker/web-user.Dockerfile"); const ownerDocker = await read("../infra/docker/web-admin.Dockerfile");
    for (const app of [user, owner]) { expect(app).toContain('require("./assets/icon.png")'); expect(app).not.toContain("<Text style={styles.logoText}>V</Text>"); expect(app).not.toContain("I18nManager.forceRTL(true)"); expect(app).toContain("UI_LANGUAGE_OPTIONS.map"); expect(app).toContain("SecureStore.setItemAsync"); }
    expect(userDocker).toContain("/app/apps/mobile-user/assets/icon.png"); expect(ownerDocker).toContain("/app/apps/mobile-admin/assets/icon.png");
    expect(userDocker).toContain("COPY packages/ads/ ./packages/ads/");
    expect(userDocker).toContain("test -s /app/packages/ads/src/top-ad-rotation.ts");
    expect(user).toContain('const topAdsEnabled = process.env.EXPO_PUBLIC_TOP_ADS_ENABLED === "true"');
    expect(user).toContain("const topAds: TopAd[] = []");
  });
  it("preserves all employees and protection-role deny-by-default", () => {
    expect(EMPLOYEE_REGISTRY).toHaveLength(23); expect(PROTECTION_ROLE_REGISTRY).toHaveLength(5);
    expect(PROTECTION_ROLE_REGISTRY.every((role) => role.allowedTools.length === 0)).toBe(true);
  });
  it("contains structured business, channel, originality, religious and pronunciation packs", async () => {
    const doc = await read("../docs/INTENSIVE_TRAINING_AND_OPERATING_PLAYBOOK.md");
    for (const phrase of ["Company, project, commerce and contract operations", "Pricing, sales and procurement", "Contract lifecycle", "Content production and channel operations", "Reach, retention and channel growth", "Originality and rights review", "Religious reference and language integrity", "Qur’an and Hadith", "Language, translation and pronunciation QA", "Integration boundary"]) expect(doc).toContain(phrase);
    expect(doc).toContain("Absolute 100% originality cannot be proven"); expect(doc).toContain("Muttafaq alayh"); expect(doc).toContain("HOLD"); expect(doc).toContain("UNAVAILABLE");
  });
  it("keeps external integration claims fail-closed", async () => { const doc = await read("../docs/INTENSIVE_TRAINING_AND_OPERATING_PLAYBOOK.md"); expect(doc).toContain("does not create OAuth"); expect(doc).toContain("Never simulate provider response"); expect(doc).toContain("explicit human approval"); });
});
