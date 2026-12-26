import { generateRobotsTxt, generateSitemap, type SeoPage, type SiteConfig } from "../../../packages/seo-engine/src/indexing-manager.js";
import { PUBLIC_SEO_ORIGIN, PUBLIC_SITEMAP_URL, resolveIndexingPolicy } from "../seo/indexing-policy.js";

interface PublishedSeoRow {
  path?: string;
  title?: string;
  description?: string;
  modified_at?: string | null;
}

interface SeoEnvironment {
  DB?: {
    prepare(query: string): {
      all(): Promise<{ results?: PublishedSeoRow[] }>;
    };
  };
}

const SITE_CONFIG: SiteConfig = {
  origin: PUBLIC_SEO_ORIGIN,
  siteName: "OQ VARENTO",
  defaultLanguage: "ar",
  allowIndexing: true
};

function safePublishedPath(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  let decoded: string;
  try { decoded = decodeURIComponent(value); } catch { return null; }
  const parts = decoded.split("/").filter(Boolean);
  if (parts.some((part) => part === "." || part === "..")) return null;
  const denied = new Set(["admin", "owner", "api", "app", "login", "register", "verify-email", "settings", "billing"]);
  if (parts.some((part) => denied.has(part.toLowerCase()))) return null;
  if (decoded !== "/" && decoded !== "/plans" && !decoded.startsWith("/public/")) return null;
  return decoded;
}

function fallbackPages(now: string): SeoPage[] {
  return [
    { url: "/", title: "OQ VARENTO — Intelligence Without Limits", description: "OQ VARENTO منصة ذكاء اصطناعي تجمع الإبداع وإدارة المشاريع والمساعد الذكي في تجربة واحدة آمنة.", modifiedAt: now, type: "website", imageUrl: PUBLIC_SEO_ORIGIN + "/og-image.png" },
    { url: "/plans", title: "الخطط والاشتراكات | OQ VARENTO", description: "استكشف خطط OQ VARENTO والمزايا المتاحة وابدأ باستخدام المنصة.", modifiedAt: now, type: "website", imageUrl: PUBLIC_SEO_ORIGIN + "/og-image.png" }
  ];
}

async function publishedPages(env: SeoEnvironment): Promise<SeoPage[]> {
  const now = new Date().toISOString();
  try {
    if (!env.DB) return fallbackPages(now);
    const result = await env.DB.prepare(
      "SELECT path, title, description, modified_at FROM public_seo_pages WHERE publication_status='published' AND visibility='public' AND indexable=1 ORDER BY path ASC LIMIT 500"
    ).all();
    const pages = (result.results ?? []).flatMap((row): SeoPage[] => {
      const path = safePublishedPath(row.path);
      if (!path) return [];
      const title = typeof row.title === "string" && row.title.trim() ? row.title.trim().slice(0, 70) : "OQ VARENTO";
      const description = typeof row.description === "string" && row.description.trim() ? row.description.trim().slice(0, 300) : "صفحة عامة منشورة من OQ VARENTO.";
      const modifiedAt = row.modified_at && !Number.isNaN(Date.parse(row.modified_at)) ? new Date(row.modified_at).toISOString() : now;
      return [{ url: path, title, description, modifiedAt, type: "website", imageUrl: PUBLIC_SEO_ORIGIN + "/og-image.png" }];
    });
    const unique = new Map<string, SeoPage>();
    for (const page of pages) unique.set(page.url, page);
    if (unique.size === 0) return fallbackPages(now);
    return [...unique.values()];
  } catch {
    return fallbackPages(now);
  }
}

function textResponse(body: string, status: number, contentType: string, robots: string): Response {
  return new Response(body, {
    status,
    headers: {
      "content-type": contentType,
      "x-robots-tag": robots,
      "cache-control": "public, max-age=300, s-maxage=900",
      "x-content-type-options": "nosniff"
    }
  });
}

export async function handleSeoRoute(request: Request, env: SeoEnvironment): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== "/robots.txt" && url.pathname !== "/sitemap.xml") return null;
  const policy = resolveIndexingPolicy(request);
  if (url.pathname === "/robots.txt") {
    if (!policy.approvedHost) return textResponse("User-agent: *\nDisallow: /\n", 200, "text/plain; charset=utf-8", "noindex, nofollow, noarchive");
    const robots = generateRobotsTxt(SITE_CONFIG, PUBLIC_SITEMAP_URL)
      .replace("Disallow: /owner/\n", "Disallow: /admin\nDisallow: /owner\n")
      .replace("Disallow: /api/\n", "Disallow: /api/\nDisallow: /app\n");
    return textResponse(robots, 200, "text/plain; charset=utf-8", "index, follow");
  }
  if (!policy.approvedHost) {
    return textResponse("", 404, "application/xml; charset=utf-8", "noindex, nofollow, noarchive");
  }
  const pages = await publishedPages(env);
  const xml = generateSitemap(SITE_CONFIG, pages);
  return textResponse(xml, 200, "application/xml; charset=utf-8", "index, follow");
}
