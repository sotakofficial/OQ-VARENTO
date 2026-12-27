import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const routerSource = readFileSync(new URL("../../cloudflare/src/routes/p0-router.ts", import.meta.url), "utf8");

describe("owner control-plane server contract", () => {
  it("is dispatched only through owner JWT verification and central policy", () => {
    expect(routerSource).toContain('const OWNER_PREFIX = "/api/v1/owner/";');
    expect(routerSource).toContain('verifyJwtSession(request, env, isOwner ? "owner" : "user")');
    expect(routerSource).toContain("await enforceCentralPolicy(env, pathname)");
    expect(routerSource).toContain('url.pathname === "/api/v1/owner/control-plane/overview"');
  });

  it("requires the tenant/project/employee-agent join for workspace runs", () => {
    expect(routerSource).toContain("t.tenant_id=r.tenant_id");
    expect(routerSource).toContain("p.tenant_id=t.tenant_id");
    expect(routerSource).toContain("a.tenant_id=r.tenant_id");
    expect(routerSource).toContain("t.agent_id=r.agent_id");
    expect(routerSource).toContain("t.project_id IS NOT NULL");
  });

  it("returns allowlisted metadata and declares the endpoint read-only", () => {
    expect(routerSource).toContain("evidenceSha256State: \"not_attached\"");
    expect(routerSource).toContain("sideEffects: false");
    expect(routerSource).not.toContain("SELECT r.output_json");
    expect(routerSource).not.toContain("SELECT details_json FROM audit_events");
  });
});
