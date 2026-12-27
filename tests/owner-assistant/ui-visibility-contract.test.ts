import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("OQ VARENTO four-surface UI visibility contract", () => {
  it("never exposes internal staff or protection registries in user web or mobile apps", () => {
    const webUser = read("../../apps/web-user/src/App.tsx");
    const mobileUser = read("../../apps/mobile-user/App.tsx");
    for (const source of [webUser, mobileUser]) {
      expect(source).not.toContain("EMPLOYEE_REGISTRY");
      expect(source).not.toContain("PROTECTION_TEAM_MATRIX");
      expect(source).not.toContain("EmployeesStudio");
      expect(source).not.toContain("الموظفون والذاكرة");
      expect(source).not.toContain("فرق الحماية");
    }
  });

  it("keeps the web owner staff directory behind an explicit drawer trigger", () => {
    const webAdmin = read("../../apps/web-admin/src/App.tsx");
    expect(webAdmin).toContain('useState(false)');
    expect(webAdmin).toContain("staffDrawerOpen &&");
    expect(webAdmin).toContain('setStaffDrawerOpen(true)');
    expect(webAdmin).toContain("EMPLOYEE_REGISTRY.map");
    expect(webAdmin).toContain("PROTECTION_TEAM_MATRIX.map");
    expect(webAdmin).not.toContain('{ id: "staff", label: "الفريق"');
    expect(webAdmin).toContain('useState<Tab>("director")');
  });

  it("keeps the mobile owner staff directory behind a connected-owner drawer", () => {
    const mobileAdmin = read("../../apps/mobile-admin/App.tsx");
    expect(mobileAdmin).toContain("staffDrawerOpen && sourceState === \"connected\"");
    expect(mobileAdmin).toContain("EMPLOYEE_REGISTRY.map");
    expect(mobileAdmin).toContain("PROTECTION_TEAM_MATRIX.map");
    expect(mobileAdmin).toContain('useState<MainTab>("director")');
    expect(mobileAdmin).toContain("لا يوجد زر تفعيل/تحرير هنا");
  });

  it("keeps all four entry routes chat-first and thinking details collapsed by default", () => {
    const webUser = read("../../apps/web-user/src/App.tsx");
    const mobileUser = read("../../apps/mobile-user/App.tsx");
    const webAdmin = read("../../apps/web-admin/src/App.tsx");
    const mobileAdmin = read("../../apps/mobile-admin/App.tsx");
    expect(webUser).toContain('useState<Message[]>([');
    expect(webUser).toContain('<details className="thinking-accordion">');
    expect(mobileUser).toContain('useState<Tab>("assistant")');
    expect(mobileUser).toContain("thinkingOpen, setThinkingOpen");
    expect(webAdmin).toContain('useState<Tab>("director")');
    expect(mobileAdmin).toContain('useState<MainTab>("director")');
    expect(mobileAdmin).toContain('<ThinkingAccordion');
  });
});
