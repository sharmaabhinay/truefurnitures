import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const configSchema = z.object({
  colorHex: z.string().regex(/^#[a-fA-F0-9]{6}$/).optional(),
  fabric: z.string().max(120).optional(), seats: z.number().int().min(1).max(12).optional(),
  isSectional: z.boolean().optional(), addons: z.record(z.string(), z.boolean()).optional(),
  price: z.number().nonnegative().optional(), sizeLabel: z.string().max(120).optional(),
  colorLabel: z.string().max(120).optional(), fabricLabel: z.string().max(120).optional(),
});

/** An unguessable share token permits one safe projection, never collection access. */
export const getSharedDesign = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ token: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { adminQuery, adminGetDoc } = await import("./firebase-admin.server");
    const rows = await adminQuery("saved_designs", [{ field: "share_token", value: data.token }], { limit: 1 });
    const design = rows[0];
    if (!design) return null;
    const sofa = typeof design["sofa_id"] === "string" ? await adminGetDoc("sofas", design["sofa_id"]) : null;
    const cfg = configSchema.safeParse(design["config"]);
    return { id: design.id, name: String(design["name"] ?? "Shared design").slice(0, 120),
      config: cfg.success ? cfg.data : {},
      sofa: sofa?.["is_published"] === true ? { slug: String(sofa["slug"] ?? ""), name: String(sofa["name"] ?? "") } : null };
  });