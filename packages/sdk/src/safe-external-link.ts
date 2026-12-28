export type SafeExternalOpenDescriptor = Readonly<{
  href: string;
  target: "_blank";
  rel: "noopener noreferrer";
  embedded: false;
  requiresHITL: true;
}>;

/**
 * Exact-host allowlist for user-initiated provider navigation.
 * This is not an OAuth implementation and grants no account permissions.
 */
export const SAFE_EXTERNAL_HOST_ALLOWLIST: readonly string[] = Object.freeze([
  "accounts.google.com",
  "www.youtube.com",
  "youtube.com",
  "www.tiktok.com",
  "tiktok.com",
  "www.instagram.com",
  "instagram.com",
  "www.facebook.com",
  "facebook.com",
  "www.linkedin.com",
  "linkedin.com",
  "x.com",
  "twitter.com",
  "login.microsoftonline.com"
]);

export function createSafeExternalOpenDescriptor(
  input: string,
  allowedHosts: readonly string[] = SAFE_EXTERNAL_HOST_ALLOWLIST
): SafeExternalOpenDescriptor {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new TypeError("SAFE_EXTERNAL_URL_INVALID");
  }
  const host = url.hostname.toLowerCase();
  const allowlist = new Set(allowedHosts.map((value) => value.toLowerCase()));
  if (url.protocol !== "https:" || !allowlist.has(host) || url.username || url.password ||
      (url.port && url.port !== "443") || host.endsWith(".") || host.includes("%") ||
      /^[0-9.]+$/.test(host) || host.includes(":")) {
    throw new TypeError("SAFE_EXTERNAL_URL_BLOCKED");
  }
  return Object.freeze({
    href: url.toString(),
    target: "_blank",
    rel: "noopener noreferrer",
    embedded: false,
    requiresHITL: true
  });
}
