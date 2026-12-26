export const PUBLIC_SEO_ORIGIN = "https://oqvarento.eu.org";
export const PUBLIC_SEO_HOST = "oqvarento.eu.org";
export const PUBLIC_SITEMAP_URL = PUBLIC_SEO_ORIGIN + "/sitemap.xml";
export const SEO_ROBOTS_DENY = "noindex, nofollow, noarchive";

export interface IndexingPolicy {
  requestHost: string;
  hostMatchesRequest: boolean;
  approvedHost: boolean;
  indexablePath: boolean;
  allowIndexing: boolean;
  robotsHeader: string;
}

function hostnameOf(value: string): string {
  try {
    return new URL(value.includes("://") ? value : "https://" + value).hostname.toLowerCase().replace(/\.$/, "");
  } catch {
    return "";
  }
}

export function isApprovedPublicPath(pathname: string): boolean {
  if (pathname === "/" || pathname === "/plans") return true;
  if (!pathname.startsWith("/public/") || pathname.startsWith("//") || pathname.includes("\\")) return false;
  let decoded: string;
  try { decoded = decodeURIComponent(pathname); } catch { return false; }
  const segments = decoded.split("/").filter(Boolean);
  if (segments.some((segment) => segment === "." || segment === "..")) return false;
  const blocked = new Set(["admin", "owner", "api", "app", "login", "register", "verify-email", "settings", "billing"]);
  return segments.length > 0 && !segments.some((segment) => blocked.has(segment.toLowerCase()));
}
export function resolveIndexingPolicy(request: Request): IndexingPolicy {
  const url = new URL(request.url);
  const requestHost = url.hostname.toLowerCase().replace(/\.$/, "");
  const hostHeader = request.headers.get("host");
  const headerHost = hostHeader ? hostnameOf(hostHeader) : requestHost;
  const hostMatchesRequest = Boolean(headerHost) && headerHost === requestHost;
  const approvedHost = hostMatchesRequest && requestHost === PUBLIC_SEO_HOST;
  const indexablePath = approvedHost && isApprovedPublicPath(url.pathname);
  const allowIndexing = indexablePath && request.method === "GET";
  return {
    requestHost,
    hostMatchesRequest,
    approvedHost,
    indexablePath,
    allowIndexing,
    robotsHeader: allowIndexing ? "index, follow" : SEO_ROBOTS_DENY
  };
}
