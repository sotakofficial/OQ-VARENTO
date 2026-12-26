export type SeoFeatureStatus = "LIVE" | "SANDBOX_MOCK" | "BETA_STAGING" | "LOCKED";
export type IndexingState = "QUEUED" | "SUBMITTED" | "MOCK_SUBMITTED" | "FAILED" | "NOT_ELIGIBLE";
export interface SeoPage { url: string; title: string; description: string; language?: string; imageUrl?: string; canonicalUrl?: string; publishedAt?: string; modifiedAt?: string; noIndex?: boolean; type?: "website" | "article" | "product" | "profile"; }
export interface SiteConfig { origin: string; siteName: string; defaultLanguage: string; allowIndexing: boolean; }
export interface CoreWebVitals { lcpMs: number | null; inpMs: number | null; cls: number | null; ttfbMs: number | null; measuredAt: string; }
export interface LinkCheck { url: string; statusCode: number | null; reachable: boolean; error?: string; }
export interface SeoFinding { code: string; severity: "critical" | "warning" | "info"; url?: string; message: string; fix: string; }
export interface IndexingRequest { url: string; type: "URL_UPDATED" | "URL_DELETED"; }
export interface IndexingResult { url: string; state: IndexingState; detail: string; status: SeoFeatureStatus; }
export interface GoogleSearchConsoleAdapter { readonly status: SeoFeatureStatus; submitSitemap(siteUrl: string, sitemapUrl: string): Promise<{ accepted: boolean; detail: string }>; inspectUrl(siteUrl: string, url: string): Promise<{ indexed: boolean | null; verdict: string }>; }
export interface GoogleIndexingAdapter { readonly status: SeoFeatureStatus; submit(request: IndexingRequest): Promise<IndexingResult>; }
export interface HttpTransport { request(url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }): Promise<{ status: number; body: string }>; }
export interface GoogleTokenProvider { accessToken(): Promise<string>; }
export const SEO_POLICY = Object.freeze({ billingKillLock: true, paidFallbackAllowed: false, defaultAdapterStatus: "SANDBOX_MOCK" as SeoFeatureStatus });
const escXml = (v: string): string => v.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c] ?? c);
const escHtml = (v: string): string => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
const validUrl = (v: string): boolean => { try { const u = new URL(v); return u.protocol === "https:" || u.protocol === "http:"; } catch { return false; } };
const canonical = (page: SeoPage, config: SiteConfig): string => {
  const origin = new URL(config.origin);
  const url = new URL(page.canonicalUrl ?? page.url, origin);
  if (!["http:", "https:"].includes(url.protocol) || url.origin !== origin.origin) throw new Error("PAGE_URL_OUTSIDE_SITE_OR_INVALID");
  url.hash = ""; return url.toString();
};
export function generateSitemap(config: SiteConfig, pages: SeoPage[]): string {
  if (!validUrl(config.origin)) throw new Error("SITE_ORIGIN_INVALID");
  const entries = pages.filter((page) => config.allowIndexing && !page.noIndex).map((page) => {
    const modified = page.modifiedAt && !Number.isNaN(Date.parse(page.modifiedAt)) ? "<lastmod>" + escXml(new Date(page.modifiedAt).toISOString()) + "</lastmod>" : "";
    return "<url><loc>" + escXml(canonical(page, config)) + "</loc>" + modified + "</url>";
  });
  return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">" + entries.join("") + "</urlset>";
}
export function generateRobotsTxt(config: SiteConfig, sitemapUrl = new URL("/sitemap.xml", config.origin).toString()): string {
  if (!validUrl(config.origin) || !validUrl(sitemapUrl)) throw new Error("ROBOTS_URL_INVALID");
  if (!config.allowIndexing) return "User-agent: *\nDisallow: /\n";
  return "User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /owner\nDisallow: /api/\nDisallow: /app\nSitemap: " + sitemapUrl + "\n";
}
export function generateMetaTags(page: SeoPage, config: SiteConfig): string {
  const url = escHtml(canonical(page, config)), title = escHtml(page.title.slice(0, 70)), description = escHtml(page.description.slice(0, 300));
  const image = page.imageUrl && validUrl(page.imageUrl) ? page.imageUrl : "";
  const robots = page.noIndex || !config.allowIndexing ? "noindex,nofollow" : "index,follow";
  const type = page.type ?? "website";
  return ["<title>" + title + "</title>", "<meta name=\"description\" content=\"" + description + "\">", "<meta name=\"robots\" content=\"" + robots + "\">", "<link rel=\"canonical\" href=\"" + url + "\">", "<meta property=\"og:type\" content=\"" + type + "\">", "<meta property=\"og:title\" content=\"" + title + "\">", "<meta property=\"og:description\" content=\"" + description + "\">", "<meta property=\"og:url\" content=\"" + url + "\">", image ? "<meta property=\"og:image\" content=\"" + escHtml(image) + "\">" : "", "<meta name=\"twitter:card\" content=\"" + (image ? "summary_large_image" : "summary") + "\">"].filter(Boolean).join("\n");
}
export function generateJsonLd(page: SeoPage, config: SiteConfig): string {
  const origin = new URL(config.origin).origin;
  const pageUrl = canonical(page, config);
  const organizationId = origin + "/#organization";
  const softwareId = origin + "/#software";
  const websiteId = origin + "/#website";
  const organization = {
    "@type": "Organization",
    "@id": organizationId,
    name: config.siteName,
    url: origin,
    logo: page.imageUrl && validUrl(page.imageUrl) ? page.imageUrl : origin + "/og-image.png"
  };
  const software = {
    "@type": "SoftwareApplication",
    "@id": softwareId,
    name: config.siteName,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: origin,
    description: page.description,
    image: page.imageUrl && validUrl(page.imageUrl) ? page.imageUrl : origin + "/og-image.png",
    publisher: { "@id": organizationId }
  };
  const webPage = {
    "@type": "WebPage",
    "@id": pageUrl + "#webpage",
    name: page.title,
    description: page.description,
    url: pageUrl,
    inLanguage: page.language ?? config.defaultLanguage,
    isPartOf: { "@id": websiteId },
    about: { "@id": softwareId },
    dateModified: page.modifiedAt && !Number.isNaN(Date.parse(page.modifiedAt)) ? new Date(page.modifiedAt).toISOString() : undefined
  };
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": websiteId,
    name: config.siteName,
    url: origin,
    publisher: organization,
    about: software,
    hasPart: webPage
  });
}
export class MockSearchConsoleAdapter implements GoogleSearchConsoleAdapter {
  readonly status = "SANDBOX_MOCK" as const;
  async submitSitemap(siteUrl: string, sitemapUrl: string) { return { accepted: true, detail: "SANDBOX_MOCK: sitemap prepared for " + siteUrl + " at " + sitemapUrl + "; no Google request was sent." }; }
  async inspectUrl(_siteUrl: string, url: string) { return { indexed: null, verdict: "SANDBOX_MOCK: live index status was not queried for " + url }; }
}
export class MockIndexingAdapter implements GoogleIndexingAdapter {
  readonly status = "SANDBOX_MOCK" as const;
  async submit(request: IndexingRequest): Promise<IndexingResult> { return { url: request.url, state: "MOCK_SUBMITTED", detail: "No Google request was sent. Configure and verify the live adapter first.", status: this.status }; }
}
export class GoogleSearchConsoleHttpAdapter implements GoogleSearchConsoleAdapter {
  readonly status = "BETA_STAGING" as const;
  constructor(private readonly http: HttpTransport, private readonly token: GoogleTokenProvider) {}
  async submitSitemap(siteUrl: string, sitemapUrl: string) {
    const access = await this.token.accessToken();
    const url = "https://www.googleapis.com/webmasters/v3/sites/" + encodeURIComponent(siteUrl) + "/sitemaps/" + encodeURIComponent(sitemapUrl);
    const response = await this.http.request(url, { method: "PUT", headers: { Authorization: "Bearer " + access } });
    return { accepted: response.status >= 200 && response.status < 300, detail: "Google Search Console HTTP " + response.status };
  }
  async inspectUrl(siteUrl: string, url: string) {
    const access = await this.token.accessToken();
    const response = await this.http.request("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", { method: "POST", headers: { Authorization: "Bearer " + access, "Content-Type": "application/json" }, body: JSON.stringify({ inspectionUrl: url, siteUrl }) });
    if (response.status < 200 || response.status >= 300) return { indexed: null, verdict: "Inspection failed with HTTP " + response.status };
    const data = JSON.parse(response.body) as { inspectionResult?: { indexStatusResult?: { verdict?: string } } };
    const verdict = data.inspectionResult?.indexStatusResult?.verdict ?? "UNKNOWN";
    return { indexed: verdict === "PASS", verdict };
  }
}
export class GoogleIndexingHttpAdapter implements GoogleIndexingAdapter {
  readonly status = "BETA_STAGING" as const;
  constructor(private readonly http: HttpTransport, private readonly token: GoogleTokenProvider) {}
  async submit(request: IndexingRequest): Promise<IndexingResult> {
    const access = await this.token.accessToken();
    const response = await this.http.request("https://indexing.googleapis.com/v3/urlNotifications:publish", { method: "POST", headers: { Authorization: "Bearer " + access, "Content-Type": "application/json" }, body: JSON.stringify({ url: request.url, type: request.type }) });
    return { url: request.url, state: response.status >= 200 && response.status < 300 ? "SUBMITTED" : "FAILED", detail: "Google Indexing API HTTP " + response.status, status: this.status };
  }
}
export interface SeoAuditInput { config: SiteConfig; pages: SeoPage[]; links: LinkCheck[]; vitals: CoreWebVitals[]; }
export interface SeoAuditReport { findings: SeoFinding[]; repairs: Array<{ priority: number; action: string; reason: string }>; generatedAt: string; status: SeoFeatureStatus; }
export class IndexingManager {
  constructor(private readonly searchConsole: GoogleSearchConsoleAdapter = new MockSearchConsoleAdapter(), private readonly indexing: GoogleIndexingAdapter = new MockIndexingAdapter()) {}
  async submitSitemap(config: SiteConfig) { const result = await this.searchConsole.submitSitemap(config.origin, new URL("/sitemap.xml", config.origin).toString()); return { ...result, status: this.searchConsole.status }; }
  async submitUrl(request: IndexingRequest): Promise<IndexingResult> {
    if (!validUrl(request.url)) return { url: request.url, state: "NOT_ELIGIBLE", detail: "Only valid HTTP(S) URLs can be submitted.", status: "LOCKED" };
    return this.indexing.submit(request);
  }
  async inspectUrl(siteUrl: string, url: string) { return this.searchConsole.inspectUrl(siteUrl, url); }
  async audit(input: SeoAuditInput): Promise<SeoAuditReport> {
    const findings: SeoFinding[] = [], repairs: SeoAuditReport["repairs"] = [], seen = new Set<string>();
    for (const page of input.pages) {
      let url: string; try { url = canonical(page, input.config); } catch {
        findings.push({ code: "INVALID_CANONICAL", severity: "critical", url: page.url, message: "Canonical URL is invalid or outside the site.", fix: "Use a canonical URL on the verified site origin." }); continue;
      }
      if (seen.has(url)) findings.push({ code: "DUPLICATE_CANONICAL", severity: "warning", url, message: "More than one page resolves to this canonical URL.", fix: "Set a unique canonical URL for each distinct page." });
      seen.add(url);
      if (page.title.trim().length < 15 || page.title.length > 70) findings.push({ code: "TITLE_LENGTH", severity: "warning", url, message: "Title length is outside 15–70 characters.", fix: "Write a unique title around 30–60 characters." });
      if (page.description.trim().length < 50 || page.description.length > 300) findings.push({ code: "DESCRIPTION_LENGTH", severity: "warning", url, message: "Meta description is too short or too long.", fix: "Write a unique summary between 50 and 160 characters." });
      if (!page.imageUrl) findings.push({ code: "OG_IMAGE_MISSING", severity: "info", url, message: "No OpenGraph image is configured.", fix: "Add an absolute HTTPS image URL that you have rights to use." });
    }
    for (const link of input.links) if (!link.reachable || (link.statusCode !== null && link.statusCode >= 400)) findings.push({ code: "BROKEN_LINK", severity: "critical", url: link.url, message: "Link is unavailable" + (link.statusCode ? " (HTTP " + link.statusCode + ")" : "") + ".", fix: "Correct the destination, restore the resource or remove the link." });
    const latest = input.vitals.at(-1);
    if (latest?.lcpMs !== null && latest?.lcpMs !== undefined && latest.lcpMs > 2500) findings.push({ code: "LCP_POOR", severity: "warning", message: "LCP is " + latest.lcpMs + " ms.", fix: "Optimize hero imagery, server response, caching and critical CSS." });
    if (latest?.inpMs !== null && latest?.inpMs !== undefined && latest.inpMs > 200) findings.push({ code: "INP_POOR", severity: "warning", message: "INP is " + latest.inpMs + " ms.", fix: "Reduce main-thread work and split long-running interactions." });
    if (latest?.cls !== null && latest?.cls !== undefined && latest.cls > 0.1) findings.push({ code: "CLS_POOR", severity: "warning", message: "CLS is " + latest.cls + ".", fix: "Reserve image and ad dimensions and avoid late layout shifts." });
    if (latest?.ttfbMs !== null && latest?.ttfbMs !== undefined && latest.ttfbMs > 800) findings.push({ code: "TTFB_SLOW", severity: "warning", message: "TTFB is " + latest.ttfbMs + " ms.", fix: "Review origin latency, edge caching, database query time and server rendering." });
    for (const finding of findings) repairs.push({ priority: finding.severity === "critical" ? 1 : finding.severity === "warning" ? 2 : 3, action: finding.fix, reason: finding.message });
    repairs.sort((a, b) => a.priority - b.priority);
    return { findings, repairs, generatedAt: new Date().toISOString(), status: "SANDBOX_MOCK" };
  }
}
export const seoFeature = Object.freeze({ name: "SEO and Google Indexing", status: "SANDBOX_MOCK" as SeoFeatureStatus, billingKillLock: true });
