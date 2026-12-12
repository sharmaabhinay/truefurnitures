import {
  getBrand,
  orderHtml,
  sendResend,
  statusHtml,
  STATUS_EMAIL_COPY,
  welcomeHtml,
  messageReplyHtml,
  depositStatusHtml,
  depositStatusSms,
  sendSms,
  shell,
} from "@/lib/email-templates";
import { verifiedNotificationEmail } from "./notification-security.server";

export async function sendWelcomeEmailInternal(data: { email: string; name?: string | null }) {
    if (!data.email) return { sent: false as const, error: "no_email" };
    const brand = await getBrand();
    return sendResend(data.email, `Welcome to ${brand.brand_name}`, welcomeHtml(brand, data.name), brand);
}

export async function sendOrderConfirmationEmailInternal(data: { orderId: string }) {
    const { adminGetDoc } = await import("@/lib/firebase-admin.server");
    const brand = await getBrand();
    const order = await adminGetDoc("orders", data.orderId);
    if (!order) return { sent: false as const, error: "order_not_found" };
    const profile = order['user_id']
      ? await adminGetDoc("profiles", String(order['user_id']))
      : null;
    const email = typeof order['user_id'] === "string" ? await verifiedNotificationEmail(order['user_id']) : null;
    if (!email) return { sent: false as const, error: "no_email" };
    const sofa = (order.sofa_snapshot ?? {}) as { name?: string; quantity?: number };
    const fabric = (order.fabric_snapshot ?? {}) as { name?: string };
    return sendResend(
      email,
      `Order confirmed — #${order.order_number ?? order.id.slice(0, 8).toUpperCase()} · ${brand.brand_name}`,
      orderHtml(brand, {
        id: order.id,
        orderNumber: (order['order_number'] as string | null) ?? null,
        total: Number(order.total) || 0,
        deposit_paid: Number(order.deposit_paid) || 0,
        balance_due: Number(order.balance_due) || 0,
        name: (profile?.['full_name'] as string | null) ?? null,
        item: sofa.name ?? null,
        quantity: sofa.quantity ?? null,
        fabric: fabric.name ?? null,
        city: (order['delivery_city'] as string | null) ?? null,
        eta: (order['expected_delivery_date'] as string | null) ?? null,
      }),
      brand,
    );
}

export async function sendOrderStatusEmailInternal(data: { orderId: string; status: string; note?: string | null }) {
    const copy = STATUS_EMAIL_COPY[data.status];
    if (!copy) return { sent: false as const, error: "no_template_for_status" };
    const { adminGetDoc } = await import("@/lib/firebase-admin.server");
    const brand = await getBrand();
    const order = await adminGetDoc("orders", data.orderId);
    if (!order) return { sent: false as const, error: "order_not_found" };
    const profile = order['user_id']
      ? await adminGetDoc("profiles", String(order['user_id']))
      : null;
    const email = typeof order['user_id'] === "string" ? await verifiedNotificationEmail(order['user_id']) : null;
    if (!email) return { sent: false as const, error: "no_email" };
    const orderNumber = (order['order_number'] as string | null) ?? order.id.slice(0, 8).toUpperCase();
    return sendResend(
      email,
      `${copy.subject} — #${orderNumber} · ${brand.brand_name}`,
      statusHtml(brand, {
        name: (profile?.['full_name'] as string | null) ?? null,
        orderNumber,
        status: data.status,
        note: data.note ?? null,
        eta: (order['expected_delivery_date'] as string | null) ?? null,
        orderId: order.id,
      }),
      brand,
    );
}

export async function sendMessageReplyEmailInternal(data: { customerId: string; body: string }) {
    const { adminGetDoc } = await import("@/lib/firebase-admin.server");
    const brand = await getBrand();
    const profile = await adminGetDoc("profiles", data.customerId);
    const email = await verifiedNotificationEmail(data.customerId);
    if (!email) return { sent: false as const, error: "no_email" };
    return sendResend(
      email,
      `New message from ${brand.brand_name}`,
      messageReplyHtml(brand, { name: (profile?.['full_name'] as string | null) ?? null, body: data.body }),
      brand,
    );
}

export async function sendDepositStatusNotificationInternal(data: { orderId: string; state: "paid" | "failed" | "pending"; reason?: string | null }) {
    const { adminGetDoc } = await import("@/lib/firebase-admin.server");
    const brand = await getBrand();
    const order = await adminGetDoc("orders", data.orderId);
    if (!order) return { sent: false as const, error: "order_not_found" };
    const profile = order['user_id'] ? await adminGetDoc("profiles", String(order['user_id'])) : null;
    const orderNumber =
      (order['order_number'] as string | null) ?? order.id.slice(0, 8).toUpperCase();
    const total = Number(order['total']) || 0;
    const amount =
      data.state === "paid"
        ? Number(order['deposit_paid']) || Math.round(total * 0.2)
        : Math.round(total * 0.2);
    const balance = Number(order['balance_due']) || Math.max(0, total - amount);

    const email = typeof order['user_id'] === "string" ? await verifiedNotificationEmail(order['user_id']) : null;
    let emailResult: { sent: boolean; error?: string } = { sent: false, error: "no_email" };
    if (email) {
      emailResult = await sendResend(
        email,
        `${data.state === "paid" ? "Deposit received" : data.state === "failed" ? "Deposit payment failed" : "Deposit payment pending"} — #${orderNumber} · ${brand.brand_name}`,
        depositStatusHtml(brand, {
          name: (profile?.['full_name'] as string | null) ?? null,
          orderNumber,
          orderId: order.id,
          state: data.state,
          amount,
          balance,
          reason: data.reason ?? null,
        }),
        brand,
      );
    }

    const phoneRaw =
      (profile?.['phone'] as string | null) ?? (order['delivery_phone'] as string | null) ?? null;
    const phone = phoneRaw
      ? phoneRaw.startsWith("+")
        ? phoneRaw
        : `+91${phoneRaw.replace(/\D/g, "").slice(-10)}`
      : null;
    const smsResult = phone
      ? await sendSms(phone, depositStatusSms(brand, { orderNumber, orderId: order.id, state: data.state, amount }))
      : { sent: false as const, error: "no_phone" };

    return { sent: emailResult.sent || smsResult.sent, email: emailResult, sms: smsResult };
}

export async function sendQuoteStatusEmailInternal(data: { bookingId: string; status: string; note?: string | null }) {
    const { adminGetDoc } = await import("@/lib/firebase-admin.server");
    const { quoteStatusHtml, QUOTE_STATUS_COPY } = await import("@/lib/email-templates");
    const brand = await getBrand();
    const booking = await adminGetDoc("showroom_bookings", data.bookingId);
    if (!booking) return { sent: false as const, error: "not_found" };
    const email = typeof booking['email'] === "string" ? (booking['email'] as string) : null;
    if (!email) return { sent: false as const, error: "no_email" };
    const copy = QUOTE_STATUS_COPY[data.status] ?? QUOTE_STATUS_COPY['reminder'];
    if (!copy) return { sent: false as const, error: 'no_template' };
    return sendResend(
      email,
      `${copy.subject} · ${brand.brand_name}`,
      quoteStatusHtml(brand, {
        name: (booking['full_name'] as string | null) ?? null,
        status: data.status,
        note: data.note ?? null,
      }),
      brand,
    );
}
