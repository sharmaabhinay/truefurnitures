import { formatINR, formatDate } from "./format";

/** Paid-deposit orders move straight into the Build (In Production) stage. */
export const DEPOSIT_PAID_STATUS = "in_production";

export function toWhatsappDigits(phone: string | null | undefined): string | null {
  const d = String(phone ?? "").replace(/\D/g, "");
  if (/^[6-9]\d{9}$/.test(d)) return `91${d}`;
  if (/^91[6-9]\d{9}$/.test(d)) return d;
  return null;
}

export function buildSlotConfirmationUrl(
  customerPhone: string | null | undefined,
  o: { orderNumber: string; sofaName: string; depositPaid: number; balanceDue: number; eta?: string | null; customerName?: string | null },
): string | null {
  const digits = toWhatsappDigits(customerPhone);
  if (!digits) return null;
  const text = [
    `Hello${o.customerName ? ` ${o.customerName}` : ""}! Your build slot is confirmed at True Furniture's.`,
    `Order #: ${o.orderNumber}`,
    `Sofa: ${o.sofaName}`,
    `Deposit received: ${formatINR(o.depositPaid)}`,
    `Balance due on delivery: ${formatINR(o.balanceDue)}`,
    o.eta ? `Expected delivery: ${formatDate(o.eta)}` : "",
    `Your sofa is now in Build — we'll share workshop photos as it takes shape.`,
  ].filter(Boolean).join("\n");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
