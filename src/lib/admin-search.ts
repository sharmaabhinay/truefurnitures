import { ADMIN_ACTIONS } from "@/lib/admin-shortcuts";

export type SearchKind = "order" | "customer" | "product" | "manufacturer" | "section";
export type SearchEntry = {
  kind: SearchKind;
  id: string;
  title: string;
  subtitle: string;
  /** Extra text that can match but is not shown as the title. */
  keywords: string[];
};
export type SearchGroup = { kind: SearchKind; label: string; results: SearchEntry[]; total: number };

type Row = Record<string, unknown>;
export type SearchSources = { orders?: Row[]; customers?: Row[]; products?: Row[]; manufacturers?: Row[] };

export const SEARCH_GROUP_LABELS: Record<SearchKind, string> = {
  order: "Orders",
  customer: "Customers",
  product: "Sofas",
  manufacturer: "Manufacturers",
  section: "Admin sections",
};
const KIND_ORDER: SearchKind[] = ["order", "customer", "product", "manufacturer", "section"];

export const SEARCH_SECTIONS: { key: string; label: string }[] = [
  ...ADMIN_ACTIONS.filter(([key]) => key !== "invoice").map(([key, label]) => ({ key, label })),
  { key: "attention", label: "Needs attention" },
  { key: "production", label: "Production board" },
  { key: "calendar", label: "Delivery calendar" },
  { key: "activity", label: "Activity history" },
  { key: "videos", label: "Videos" },
  { key: "ctaReport", label: "WhatsApp CTA report" },
];

const text = (value: unknown): string => (typeof value === "string" || typeof value === "number" ? String(value).trim() : "");

export function normalizeSearchText(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}
const digitsOf = (value: string) => value.replace(/\D/g, "");

/** One flat, trash-free list of everything staff can jump to. */
export function buildSearchIndex(sources: SearchSources): SearchEntry[] {
  const live = (rows: Row[] | undefined) => (rows ?? []).filter((row) => !row["deleted_at"] && text(row["id"]));
  const entries: SearchEntry[] = [];
  for (const o of live(sources.orders)) {
    const snap = (o["sofa_snapshot"] && typeof o["sofa_snapshot"] === "object" ? o["sofa_snapshot"] : {}) as Row;
    const sofa = text(snap["name"]) || "Custom sofa";
    const name = text(o["customer_name"]);
    entries.push({
      kind: "order",
      id: text(o["id"]),
      title: text(o["order_number"]) || "Order",
      subtitle: [name, sofa, text(o["delivery_city"]), text(o["status"]).replaceAll("_", " ")].filter(Boolean).join(" · "),
      keywords: [name, sofa, text(o["phone"]), text(o["email"]), text(o["delivery_city"]), text(o["delivery_address"]), text(o["discount_code"])],
    });
  }
  for (const c of live(sources.customers)) {
    const name = text(c["full_name"]) || text(c["name"]);
    const email = text(c["email"]);
    const phone = text(c["phone"]);
    entries.push({
      kind: "customer",
      id: text(c["id"]),
      title: name || email || phone || "Customer",
      subtitle: [name ? email : "", phone, text(c["city"])].filter(Boolean).join(" · "),
      keywords: [email, phone, text(c["city"])],
    });
  }
  for (const p of live(sources.products)) {
    entries.push({
      kind: "product",
      id: text(p["id"]),
      title: text(p["name"]) || "Sofa",
      subtitle: [text(p["tagline"]), p["is_published"] === true ? "Published" : "Hidden"].filter(Boolean).join(" · "),
      keywords: [text(p["slug"]), text(p["materials"])],
    });
  }
  for (const m of live(sources.manufacturers)) {
    entries.push({
      kind: "manufacturer",
      id: text(m["id"]),
      title: text(m["company"]) || "Manufacturer",
      subtitle: [text(m["contact_name"]), text(m["location"]), text(m["status"])].filter(Boolean).join(" · "),
      keywords: [text(m["contact_name"]), text(m["phone"]), text(m["email"]), text(m["location"]), text(m["specialities"])],
    });
  }
  for (const s of SEARCH_SECTIONS) entries.push({ kind: "section", id: s.key, title: s.label, subtitle: "Open section", keywords: [] });
  return entries;
}

function scoreToken(token: string, title: string, rest: string[], restDigits: string): number {
  if (title === token) return 100;
  if (title.startsWith(token)) return 70;
  if (title.split(/[\s-]+/).some((word) => word.startsWith(token))) return 50;
  if (title.includes(token)) return 30;
  if (rest.some((field) => field.split(/[\s@.-]+/).some((word) => word.startsWith(token)))) return 20;
  if (rest.some((field) => field.includes(token))) return 10;
  const digits = digitsOf(token);
  // Phone numbers match however they were typed: spaces, dashes or +91.
  if (digits.length >= 4 && digits.length === token.replace(/[\s+()-]/g, "").length && restDigits.includes(digits)) return 15;
  return 0;
}

/** Every typed word must match; results are grouped by type, best match first. */
export function searchAdmin(index: SearchEntry[], query: string, perGroup = 6): SearchGroup[] {
  const normalized = normalizeSearchText(query);
  if (normalized.length < 2) return [];
  const compactDigits = digitsOf(normalized);
  const isPhone = compactDigits.length >= 4 && /^[\d\s+()-]+$/.test(normalized);
  // Drop a country code so "+91 98260…" finds numbers saved without it.
  const tokens = isPhone ? [compactDigits.length > 10 ? compactDigits.slice(-10) : compactDigits] : normalized.split(" ");
  const scored: { entry: SearchEntry; score: number }[] = [];
  for (const entry of index) {
    const title = normalizeSearchText(entry.title);
    const rest = [entry.subtitle, ...entry.keywords].filter(Boolean).map(normalizeSearchText);
    const restDigits = entry.keywords.map(digitsOf).filter((d) => d.length >= 4).join(" ");
    let total = 0;
    let matched = true;
    for (const token of tokens) {
      const score = scoreToken(token, title, rest, restDigits);
      if (!score) { matched = false; break; }
      total += score;
    }
    if (matched) scored.push({ entry, score: total });
  }
  return KIND_ORDER.map((kind) => {
    const hits = scored.filter((row) => row.entry.kind === kind).sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title));
    return { kind, label: SEARCH_GROUP_LABELS[kind], results: hits.slice(0, perGroup).map((row) => row.entry), total: hits.length };
  }).filter((group) => group.total > 0);
}
