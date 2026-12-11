import { z } from "zod";
import { documentId } from "./notification-security";
import { isProductLive } from "./availability";

const short = z.string().trim().max(120);
export const checkoutLineSchema = z.object({
  sofa_id: documentId,
  sofa_snapshot: z.object({ quantity: z.number().int().min(1).max(10) }),
  fabric_snapshot: z.object({ name: short }),
  size_snapshot: z.object({ label: short.nullable().optional(), color: short.nullable().optional() }),
  addons_snapshot: z.array(short).max(4),
  delivery_city: z.enum(["Indore", "Ujjain"]),
  delivery_address: z.string().trim().min(5).max(1500),
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,20}$/),
  customer_notes: z.string().max(2000).nullable().optional(),
  attachment_url: z.string().max(2000).url().refine(v => v.startsWith("https://")).nullable().optional(),
  attachment_name: short.nullable().optional(),
  checkout_session: z.string().max(128).optional(),
});

export const checkoutInputSchema = z.object({ code: z.string().max(40).nullable(), checkoutId: z.string().uuid(), orders: z.array(checkoutLineSchema).min(1).max(50) });
export type CheckoutLine = z.infer<typeof checkoutLineSchema>;
const key = (v: string) => v.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const optionsArray = (v: unknown): Record<string, unknown>[] => Array.isArray(v) ? v.map(record) : [];

/** Derives totals and catalogue snapshots; submitted prices/extra fields never survive. */
export function priceCheckoutLine(line: CheckoutLine, sofa: Record<string, unknown>) {
  if (sofa["is_published"] !== true || sofa["deleted_at"] || !isProductLive(sofa)) throw new Error("Sofa unavailable");
  const base = Number(sofa["sale_price"] ?? sofa["base_price"]);
  if (!Number.isFinite(base) || base <= 0) throw new Error("Sofa price unavailable");
  const options = record(sofa["product_options"]);
  const fabrics = optionsArray(options["fabrics"]);
  const sizes = optionsArray(options["sizes"]);
  const size = line.size_snapshot.label ?? "";
  let sized = base;
  if (size) {
    if (sizes.length) {
      const match = sizes.find(s => s["label"] === size);
      if (!match) throw new Error("Size unavailable");
      const sizePrice = Number(match["price"]);
      const originalBase = Number(sofa["base_price"]);
      sized = sizePrice > 0 && originalBase > 0 ? Math.round(base * sizePrice / originalBase) : base;
    } else {
      const multipliers: Record<string, number> = { "2 Seater": .85, "3 Seater": 1, "4 Seater": 1.2, "L-Sectional": 1.45 };
      const mult = multipliers[size];
      if (!mult) throw new Error("Size unavailable");
      sized = Math.round(base * mult);
    }
  }
  const fabric = line.fabric_snapshot.name;
  let adjustment = 0;
  if (fabrics.length) {
    const match = fabrics.find(f => key(String(f["name"])) === key(fabric));
    if (!match) throw new Error("Fabric unavailable");
    adjustment = Number(match["priceAdjust"]) || 0;
  } else {
    const defaults: Record<string, number> = { boucle: 0, boucl: 0, linen: 0, velvet: 5000, leather: 12000, "full-grain-leather": 12000 };
    if (defaults[key(fabric)] === undefined) throw new Error("Fabric unavailable");
    adjustment = size ? defaults[key(fabric)] ?? 0 : 0;
  }
  const extras: Record<string, number> = { "Cup holder": 3000, "Footrest ottoman": 5000, "USB charging": 2500, "Hidden storage": 4000 };
  if (new Set(line.addons_snapshot).size !== line.addons_snapshot.length) throw new Error("Duplicate add-on");
  const addonPrice = line.addons_snapshot.reduce((sum, label) => {
    const price = extras[label];
    if (price === undefined) throw new Error("Add-on unavailable");
    return sum + price;
  }, 0);
  const unitPrice = sized + adjustment + addonPrice;
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) throw new Error("Configuration price unavailable");
  return { ...line, sofa_snapshot: { name: sofa["name"], slug: sofa["slug"], image: sofa["hero_image"] ?? null, unit_price: unitPrice, quantity: line.sofa_snapshot.quantity }, subtotal: unitPrice * line.sofa_snapshot.quantity };
}