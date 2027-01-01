import { describe, expect, it } from "vitest";
import { handleSeoRoute } from "../../cloudflare/src/routes/seo-routes.js";
import { resolveIndexingPolicy } from "../../cloudflare/src/seo/indexing-policy.js";
import { applyPublicSeoHtml } from "../../cloudflare/src/templates/public-html.js";
import { readFileSync } from "node:fs";

const fakeEnv = {
  DB: {
    prepare: (_query: string) => ({
      all: async () => ({
        results: [
          { path: "/", title: "OQ VARENTO", description: "منصة ذكاء اصطناعي متكاملة وآمنة لصناعة المحتوى وإدارة المشاريع.", modified_at: "2026-12-25T10:00:00.000Z" },
          { path: "/plans", title: "الخطط | OQ VARENTO", description: "تعرف على الخطط والمزايا المتاحة في منصة OQ VARENTO.", modified_at: "2026-12-25T11:00:00.000Z" },
          { path: "/owner/secret", title: "Private", description: "Must never be listed.", modified_at: "2026-12-25T11:00:00.000Z" },
          { path: "/public/news", title: "Public news", description: "A published public page available to search engines.", modified_at: "2026-12-25T12:00:00.000Z" }
        ]
      })
    })
  }
};

describe("OQ VARENTO indexing policy", () => {
  it("blocks all indexing on workers.dev robots and sitemap endpoints", async () => {
    const robots = await handleSeoRoute(new Request("https://oq-varento-staging.sotakofficial1.workers.dev/robots.txt"), fakeEnv);
    expect(robots?.status).toBe(200);
    expect(await robots?.text()).toContain("Disallow: /");
    expect(robots?.headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");

    const sitemap = await handleSeoRoute(new Request("https://oq-varento-staging.sotakofficial1.workers.dev/sitemap.xml"), fakeEnv);
    expect(sitemap?.status).toBe(404);
    expect(await sitemap?.text()).toBe("");
    expect(sitemap?.headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");

    const policy = resolveIndexingPolicy(new Request("https://oq-varento-staging.sotakofficial1.workers.dev/"));
    expect(policy.allowIndexing).toBe(false);
    expect(policy.robotsHeader).toContain("noindex");
  });

  it("denies every non-approved hostname, not only workers.dev", async () => {
    for (const host of ["preview.example.com", "other.workers.dev"]) {
      const robots = await handleSeoRoute(new Request("https://" + host + "/robots.txt"), fakeEnv);
      expect(await robots?.text()).toContain("Disallow: /");
      expect(robots?.headers.get("x-robots-tag")).toContain("noindex");
      const sitemap = await handleSeoRoute(new Request("https://" + host + "/sitemap.xml"), fakeEnv);
      expect(sitemap?.status).toBe(404);
      expect(sitemap?.headers.get("x-robots-tag")).toContain("noindex");
    }
  });

  it("rejects Host header spoofing even when the request URL uses the approved domain", () => {
    const request = new Request("https://oqvarento.eu.org/robots.txt", { headers: { host: "attacker.example" } });
    const policy = resolveIndexingPolicy(request);
    expect(policy.hostMatchesRequest).toBe(false);
    expect(policy.allowIndexing).toBe(false);
  });

  it("keeps private routes disallowed on the approved public domain", async () => {
    const robots = await handleSeoRoute(new Request("https://oqvarento.eu.org/robots.txt"), fakeEnv);
    const body = await robots?.text() ?? "";
    expect(body).toContain("Disallow: /admin");
    expect(body).toContain("Disallow: /owner");
    expect(body).toContain("Disallow: /api/");
    expect(body).toContain("Disallow: /app");
    expect(body).toContain("Sitemap: https://oqvarento.eu.org/sitemap.xml");
    expect(robots?.headers.get("x-robots-tag")).toBe("index, follow");
  });

  it("keeps all private admin, API and app paths noindex while preserving approved public pages", () => {
    for (const path of ["/admin", "/admin/users", "/owner", "/owner/assistant", "/api", "/api/v1/user/conversations", "/api/v1/owner/project-map", "/app", "/app/chat"]) {
      const policy = resolveIndexingPolicy(new Request("https://oqvarento.eu.org" + path));
      expect(policy.allowIndexing, path).toBe(false);
      expect(policy.robotsHeader, path).toBe("noindex, nofollow, noarchive");
    }
    for (const path of ["/", "/plans"]) {
      const policy = resolveIndexingPolicy(new Request("https://oqvarento.eu.org" + path));
      expect(policy.allowIndexing, path).toBe(true);
      expect(policy.robotsHeader, path).toBe("index, follow");
    }
  });

  it("generates valid sitemap XML with ISO lastmod and excludes private paths", async () => {
    const sitemap = await handleSeoRoute(new Request("https://oqvarento.eu.org/sitemap.xml"), fakeEnv);
    const xml = await sitemap?.text() ?? "";
    expect(sitemap?.status).toBe(200);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml.endsWith("</urlset>")).toBe(true);
    expect(xml.split("<url>").length - 1).toBe(xml.split("</url>").length - 1);
    expect(xml).toContain("<lastmod>2026-12-25T10:00:00.000Z</lastmod>");
    expect(xml).toContain("https://oqvarento.eu.org/public/news");
    expect(xml).not.toContain("/owner/secret");
    expect(xml).not.toContain("/admin");
    expect(xml).not.toContain("/api/");
    expect(xml).not.toContain("/og-image.png");
    expect(xml.match(/<url>/g)?.length).toBe(3);
  });

  it("serves only database-published public pages with SEO metadata", async () => {
    const env = {
      DB: {
        prepare: (_query: string) => ({
          bind: (...values: unknown[]) => ({
            first: async () => values[0] === "/public/news"
              ? { path: String(values[0]), title: "Public News", description: "A safe public page description.", modified_at: "2026-12-25T12:00:00.000Z" }
              : null
          }),
          all: async () => ({ results: [] })
        })
      }
    };
    const response = await import("../../cloudflare/src/routes/seo-routes.js").then(({ handlePublishedPageRoute }) =>
      handlePublishedPageRoute(new Request("https://oqvarento.eu.org/public/news"), env)
    );
    expect(response?.status).toBe(200);
    expect(response?.headers.get("x-robots-tag")).toBe("index, follow");
    const html = await response?.text() ?? "";
    expect(html).toContain('<link rel="canonical" href="https://oqvarento.eu.org/public/news">');
    expect(html).toContain('property="og:image" content="https://oqvarento.eu.org/og-image.svg"');
    expect(html).toContain('<link rel="canonical" href="https://oqvarento.eu.org/public/news">');
    expect(html).not.toContain("og-image.png");
    expect(html).not.toContain("<script>alert");
  });

  it("renders canonical, complete OpenGraph, valid Organization and SoftwareApplication JSON-LD", () => {
    const html = applyPublicSeoHtml("<!doctype html><html><head><title>old</title></head><body>public</body></html>", {
      path: "/", title: "OQ VARENTO — Intelligence Without Limits", description: "منصة ذكاء اصطناعي تجمع الإبداع وإدارة المشاريع والمساعد الذكي في تجربة واحدة آمنة."
    }, true);
    expect(html).toContain('<link rel="canonical" href="https://oqvarento.eu.org/">');
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:description"');
    expect(html).toContain('property="og:url"');
    expect(html).toContain('property="og:type"');
    expect(html).toContain('property="og:image" content="https://oqvarento.eu.org/og-image.svg"');
    expect(html).not.toContain('name="robots" content="noindex');

    const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    expect(match?.[1]).toBeTruthy();
    const schema = JSON.parse(match![1]!) as { "@type": string; publisher: { "@type": string; logo: string }; about: { "@type": string; image: string }; hasPart: { "@type": string } };
    expect(schema["@type"]).toBe("WebSite");
    expect(schema.publisher["@type"]).toBe("Organization");
    expect(schema.about["@type"]).toBe("SoftwareApplication");
    expect(schema.hasPart["@type"]).toBe("WebPage");
    expect(schema.publisher.logo).toBe("https://oqvarento.eu.org/og-image.svg");
    expect(schema.about.image).toBe("https://oqvarento.eu.org/og-image.svg");
    expect(html).not.toContain("og-image.png");
  });

  it("ships a real PNG social image generated by the deterministic asset script", () => {
    const png = readFileSync("public/og-image.png");
    expect(png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);
    expect(png.length).toBeGreaterThan(6000);
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
  });
});
