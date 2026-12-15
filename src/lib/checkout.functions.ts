import { createServerFn } from "@tanstack/react-start";
import { checkoutInputSchema, priceCheckoutLine } from "./checkout-security";
import { requireFirebaseAuth } from "./auth/firebase-auth-middleware";
import { allocateCouponDiscount, type CouponRule } from "./coupon-rules";

export const placeCheckoutOrders = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((v: unknown) => checkoutInputSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { requireCustomerPurchase } = await import("./staff-purchase.server");
    await requireCustomerPurchase(context.userId, context.role);
    const { adminTransaction, adminQuery } = await import("./firebase-admin.server");
    const { checkCustomerCoupon } = await import("./coupon.server");
    const { requireCheckoutPhone } = await import("./phone-verification.server");
    for (const phone of new Set(data.orders.map(o => o.phone))) await requireCheckoutPhone(context.userId, phone);
    return adminTransaction(async tx => {
      const receiptId = `${context.userId}_${data.checkoutId}`;
      const receipt = await tx.get("checkout_receipts", receiptId);
      if (receipt) return receipt['order_ids'] as string[];
      const priced = [];
      for (const line of data.orders) {
        const sofa = await tx.get("sofas", line.sofa_id);
        if (!sofa) throw new Error("Sofa unavailable");
        priced.push(priceCheckoutLine(line, sofa));
      }
      const lines = priced.map(o => ({ sofaId: o.sofa_id, lineTotal: o.subtotal }));
      let discounts = lines.map(() => 0);
      if (data.code) {
        const found = await adminQuery("coupons", [{ field: "code", value: data.code.toUpperCase() }], { limit: 1 });
        const id = found[0]?.id;
        if (!id) throw new Error("Invalid or inactive coupon");
        const locked = await tx.get("coupons", id);
        if (!locked) throw new Error("Coupon unavailable");
        const result = await checkCustomerCoupon(data.code, context.userId, lines, locked as CouponRule & { id: string });
        if (!result.ok) throw new Error(result.error);
        discounts = allocateCouponDiscount(lines, result.discount, result.eligibleSofaIds);
        tx.set("coupons", id, { uses_count: Number(locked['uses_count'] ?? 0) + 1 });
      }
      const now = new Date().toISOString();
      const orderIds = priced.map((o, i) => {
        const id = crypto.randomUUID();
        const total = (lines[i]?.lineTotal ?? 0) - (discounts[i] ?? 0);
        tx.set("orders", id, { ...o, order_number: `TF-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, expected_delivery_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10), user_id: context.userId, checkout_id: data.checkoutId, discount_code: data.code?.toUpperCase() ?? null, discount: discounts[i] ?? 0, total, balance_due: total - Math.round(total * .2), deposit_paid: 0, status: "pending_deposit", created_at: now });
        tx.set("order_status_history", crypto.randomUUID(), { order_id: id, user_id: context.userId, status: "pending_deposit", note: "Order placed", created_at: now });
        return id;
      });
      tx.set("checkout_receipts", receiptId, { user_id: context.userId, order_ids: orderIds, created_at: now });
      return orderIds;
    });
  });
