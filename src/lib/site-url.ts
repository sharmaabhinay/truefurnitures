/** The site's public address. Canonical links, og:url and structured data use this fixed value, never the request host. */
export const SITE_ORIGIN = "https://truefurnitures.lovable.app";

/** Absolute public URL for a site path such as "/collections". */
export function pageUrl(path: string): string {
  return `${SITE_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}

export function canonicalLink(path: string) {
  return { rel: "canonical", href: pageUrl(path) };
}

export function ogUrl(path: string) {
  return { property: "og:url", content: pageUrl(path) };
}
