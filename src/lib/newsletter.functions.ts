import { createServerFn } from "@tanstack/react-start";
import { newsletterSchema, subscriberKey } from "./newsletter";

export const subscribeNewsletter = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => newsletterSchema.parse(input))
  .handler(async ({ data }) => {
    const { adminGetDoc, adminQuery, adminTransaction } = await import("./firebase-admin.server");
    const settings = await adminGetDoc("site_settings", "default");
    const popup = settings?.["welcome_popup"];
    if (!popup || typeof popup !== "object" || Array.isArray(popup) || popup["enabled"] !== true) {
      throw new Error("Subscriptions are currently unavailable.");
    }
    const key = await subscriberKey(data.email);
    const legacy = await adminQuery("newsletter_subscribers", [{ field: "email", value: data.email }], { limit: 1 });
    await adminTransaction(async tx => {
      const existing = await tx.get("newsletter_subscribers", key);
      if (existing || legacy.length > 0) return;
      tx.set("newsletter_subscribers", key, {
        email: data.email, city: data.city, source: "welcome_popup",
        discount_code: typeof popup["discount_code"] === "string" ? popup["discount_code"] : "",
        created_at: new Date().toISOString(),
      });
    });
    // The same response for new and existing subscribers prevents email enumeration.
    return { ok: true, code: typeof popup["discount_code"] === "string" ? popup["discount_code"] : "" };
  });