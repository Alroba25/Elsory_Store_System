import type { Metadata } from "next";

const FALLBACK_SITE_URL = "https://elsory-store-three.vercel.app";

function resolveSiteUrl(): string {
  const candidates = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    FALLBACK_SITE_URL,
  ];

  for (const raw of candidates) {
    const cleaned = raw?.trim();
    if (!cleaned) continue;
    try {
      const normalized = /^https?:\/\//i.test(cleaned)
        ? cleaned
        : `https://${cleaned}`;
      return new URL(normalized).origin;
    } catch {
      // Try next candidate
    }
  }

  return FALLBACK_SITE_URL;
}

export const SITE_URL = resolveSiteUrl();
export const SITE_NAME = "ELSORY STORE | السوري ستور";
export const SITE_DEFAULT_TITLE =
  "ELSORY STORE | السوري ستور للموبايلات والإلكترونيات والإكسسوارات";
export const SITE_DEFAULT_DESCRIPTION =
  "كل اللي بتدور عليه.. هتلاقيه في السوري ستور. عالم متكامل من الموبايلات والإلكترونيات والإكسسوارات، وموزع معتمد لمنتجات Apple، ونظام إدارة المبيعات والمخزون.";

export const SITE_OG_IMAGE = {
  url: "/images/og-elsory.png",
  width: 1200,
  height: 630,
  alt: "ELSORY STORE — السوري ستور للموبايلات والإلكترونيات والإكسسوارات",
  type: "image/png",
} as const;

export const SITE_LOGO_ICON = "/images/elsory-logo.png";

export function buildPageMetadata(options: {
  title: string;
  description: string;
  path?: string;
  noIndex?: boolean;
  absoluteTitle?: boolean;
}): Metadata {
  const fullTitle = options.absoluteTitle
    ? options.title
    : `${options.title} | ELSORY STORE`;
  const canonicalPath = options.path ?? "/";

  return {
    title: options.absoluteTitle ? { absolute: options.title } : options.title,
    description: options.description,
    alternates: {
      canonical: canonicalPath,
    },
    ...(options.noIndex
      ? {
          robots: {
            index: false,
            follow: false,
          },
        }
      : {}),
    openGraph: {
      type: "website",
      locale: "ar_EG",
      url: canonicalPath,
      siteName: SITE_NAME,
      title: fullTitle,
      description: options.description,
      images: [SITE_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: options.description,
      images: [SITE_OG_IMAGE.url],
    },
  };
}
