import { createServerFn } from "@tanstack/react-start";
import { requireFirebaseAuth } from "./auth/firebase-auth-middleware";
import { DEFAULT_BRAND } from "./brand";
import { isProductLive } from "./availability";
import { buildWhatsappOrderUrl, formatOrderNumber, whatsappOrderRequestSchema } from "./whatsapp-order";

export const submitWhatsappOrderRequest = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((v: unknown) => whatsappOrderRequestSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { requireCustomerPurchase } = await import("./staff-purchase.server");
    await requireCustomerPurchase(context.userId, context.role);
    const { adminGetDoc, adminTransaction } = await import("./firebase-admin.server");
    const { requireCheckoutPhone } = await import("./phone-verification.server");
    await requireCheckoutPhone(context.userId, data.phone);
    const sofa = await adminGetDoc("sofas", data.sofaId);
    if (!sofa || !isProductLive(sofa)) {
      throw new Error("That sofa is currently unavailable. Please pick another model.");
    }
    const unitPrice = Number(sofa["base_price"] ?? 0);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      throw new Error("Selected sofa does not have a valid price yet.");
    }
    const sofaName = String(sofa["name"] ?? "Custom Sofa");
    const sofaSlug = String(sofa["slug"] ?? "");
    const heroImage = typeof sofa["hero_image"] === "string" ? sofa["hero_image"] : null;

    const settings = await adminGetDoc("site_settings", "default").catch(() => null);
    const brandWhatsapp =
      typeof settings?.["whatsapp"] === "string" && settings["whatsapp"].trim()
        ? settings["whatsapp"].trim()
        : DEFAULT_BRAND.whatsapp;

    const subtotal = unitPrice * data.quantity;
    const deposit = Math.round(subtotal * 0.2);
    const orderId = crypto.randomUUID();
    const orderNumber = formatOrderNumber();
    const now = new Date().toISOString();
    const addressBlob = [data.address, `Name: ${data.fullName}`].filter(Boolean).join(" · ");

    await adminTransaction(async (tx) => {
      tx.set("orders", orderId, {
        user_id: context.userId,
        source: "whatsapp_request",
        order_number: orderNumber,
        sofa_id: data.sofaId,
        sofa_snapshot: {
          name: sofaName,
          slug: sofaSlug,
          image: heroImage,
          unit_price: unitPrice,
          quantity: data.quantity,
        },
        fabric_snapshot: { name: data.fabric },
        size_snapshot: { label: data.size || null },
        addons_snapshot: [],
        subtotal,
        discount: 0,
        total: subtotal,
        discount_code: null,
        deposit_paid: 0,
        balance_due: subtotal - deposit,
        status: "pending_deposit",
        delivery_city: data.city,
        delivery_address: addressBlob,
        phone: data.phone,
        customer_notes: data.notes || null,
        expected_delivery_date: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().slice(0, 10),
        created_at: now,
      });
      tx.set("order_status_history", crypto.randomUUID(), {
        order_id: orderId,
        user_id: context.userId,
        status: "pending_deposit",
        note: "Order requested via WhatsApp",
        created_at: now,
      });
    });

    const whatsappUrl = buildWhatsappOrderUrl(brandWhatsapp, {
      orderNumber,
      sofaName,
      fabric: data.fabric,
      size: data.size || null,
      quantity: data.quantity,
      total: subtotal,
      fullName: data.fullName,
      city: data.city,
      notes: data.notes || null,
    });

    return { orderId, orderNumber, sofaName, total: subtotal, deposit, whatsappUrl };
  });