import { safeHref, safeImage, type PageSection } from "@/lib/page-layout";
import type { HeaderCta, NavigationItem } from "@/lib/site-navigation";

function validDestination(value: string | undefined, image = false) {
  const safe = image ? safeImage(value) : safeHref(value);
  if (!safe) return false;
  if (safe.startsWith("/")) return true;
  try { return new URL(safe).protocol === "https:" && Boolean(new URL(safe).hostname); }
  catch { return false; }
}

function validButton(label: string | undefined, url: string | undefined) {
  const hasLabel = Boolean(label?.trim());
  const hasUrl = Boolean(url?.trim());
  return !hasLabel && !hasUrl || hasLabel && hasUrl && validDestination(url);
}

/** Reject incomplete or unsafe drafts instead of silently discarding fields on Save. */
export function validatePageEditorDraft(rows: PageSection[], navigation: NavigationItem[], headerCta: HeaderCta): string | null {
  for (const item of navigation) {
    if (!item.label.trim() || !validDestination(item.url)) return `Navigation link “${item.label || "Untitled"}” needs a label and a valid site path or HTTPS URL.`;
  }
  if (headerCta.enabled && (!headerCta.label.trim() || !validDestination(headerCta.url))) return "The header button needs text and a valid site path or HTTPS URL.";
  for (const section of rows) {
    const name = section.title || section.type;
    if (section.image && !validDestination(section.image, true)) return `${name}: use an HTTPS image URL or a site path beginning with /.`;
    for (const [key, url] of Object.entries(section.images ?? {})) {
      if (url && !validDestination(url, true)) return `${name}: the ${key} image needs an HTTPS URL or a site path beginning with /.`;
    }
    if (!validButton(section.buttonLabel, section.buttonUrl)) return `${name}: complete both the primary button text and its valid link, or clear both.`;
    if (!validButton(section.secondaryButtonLabel, section.secondaryButtonUrl)) return `${name}: complete both the secondary button text and its valid link, or clear both.`;
    for (const button of section.buttons ?? []) {
      if (!validButton(button.label, button.url)) return `${name}: every additional button needs text and a valid site path or HTTPS URL.`;
    }
    for (const [index, slide] of (section.heroSlides ?? []).entries()) {
      if (!validButton(slide.buttonLabel, slide.buttonUrl)) return `${name}, slide ${index + 1}: complete both the button text and its valid link, or clear both.`;
    }
  }
  return null;
}
