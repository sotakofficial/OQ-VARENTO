import { generateJsonLd, generateMetaTags, type SeoPage, type SiteConfig } from "../../../packages/seo-engine/src/indexing-manager.js";
import { PUBLIC_SEO_ORIGIN, SEO_ROBOTS_DENY } from "../seo/indexing-policy.js";

const escapeJsonForHtml = (value: string): string => value.replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");

export interface PublicHtmlSeoInput {
  path: string;
  title: string;
  description: string;
  modifiedAt?: string;
}

export function applyPublicSeoHtml(html: string, input: PublicHtmlSeoInput, allowIndexing: boolean): string {
  const page: SeoPage = {
    url: input.path,
    title: input.title,
    description: input.description,
    modifiedAt: input.modifiedAt ?? new Date().toISOString(),
    type: "website",
    imageUrl: PUBLIC_SEO_ORIGIN + "/og-image.png"
  };
  const config: SiteConfig = {
    origin: PUBLIC_SEO_ORIGIN,
    siteName: "OQ VARENTO",
    defaultLanguage: "ar",
    allowIndexing
  };
  const withoutConflictingTags = html
    .replace(/<title>[\s\S]*?<\/title>/gi, "")
    .replace(/<link\s+rel=["']canonical["'][^>]*>/gi, "")
    .replace(/<meta\s+name=["']description["'][^>]*>/gi, "")
    .replace(/<meta\s+name=["']robots["'][^>]*>/gi, "")
    .replace(/<meta\s+property=["']og:(?:title|description|url|type|image)["'][^>]*>/gi, "")
    .replace(/<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, "");
  if (!allowIndexing) {
    return withoutConflictingTags.replace("</head>", '<meta name="robots" content="' + SEO_ROBOTS_DENY + '"><meta property="og:image" content="' + PUBLIC_SEO_ORIGIN + '/og-image.png"></head>');
  }
  const meta = generateMetaTags(page, config);
  const jsonLd = escapeJsonForHtml(generateJsonLd(page, config));
  const schema = '<script type="application/ld+json">' + jsonLd + "</script>";
  return withoutConflictingTags.replace("</head>", meta + "\n" + schema + "\n</head>");
}
