import { formatINR, formatDate, STATUS_META } from "./format";
import { toWhatsappDigits } from "./deposit-build";

export type OrderUpdateInfo = { status: string; orderNumber: string; sofaName: string; balanceDue: number; customerName?: string | null; city?: string | null; eta?: string | null };
export type OrderUpdateTemplate = { key: "progress" | "delivery" | "balance"; label: string; url: string };

/**
 * Prefilled WhatsApp updates staff can open for an order. Each one is offered
 * only at the stages it is true for and quotes recorded values only; opening
 * the chat does not send anything.
 */
export function orderUpdateTemplates(customerPhone: string | null | undefined, o: OrderUpdateInfo): OrderUpdateTemplate[] {
  const digits = toWhatsappDigits(customerPhone);
  if (!digits) return [];
  const hello = `Hello${o.customerName ? ` ${o.customerName}` : ""}!`;
  const head = [`Order #: ${o.orderNumber}`, `Sofa: ${o.sofaName}`];
  const eta = o.eta ? `Expected delivery: ${formatDate(o.eta)}` : "";
  const balance = o.balanceDue > 0 ? `Balance due on delivery: ${formatINR(o.balanceDue)}` : "";
  const link = (lines: string[]) => `https://wa.me/${digits}?text=${encodeURIComponent(lines.filter(Boolean).join("\n"))}`;
  const out: OrderUpdateTemplate[] = [];
  if (o.status === "in_production" || o.status === "quality_check") {
    out.push({ key: "progress", label: "Workshop update", url: link([
      `${hello} Here is an update on your True Furniture's order.`, ...head,
      `Stage: ${STATUS_META[o.status]?.label ?? o.status}`,
      o.status === "in_production" ? "Your sofa is being built in our workshop." : "Your sofa is built and is in its final inspection.",
      eta,
    ]) });
  }
  if (o.status === "shipped" || o.status === "out_for_delivery") {
    out.push({ key: "delivery", label: o.status === "shipped" ? "Dispatch update" : "Out for delivery", url: link([
      `${hello} ${o.status === "shipped" ? `Your True Furniture's sofa has been dispatched${o.city ? ` to ${o.city}` : ""}.` : "Your True Furniture's sofa is out for delivery."}`, ...head,
      eta, balance,
      "Please keep the delivery spot clear and someone available to receive it.",
    ]) });
  }
  if (o.balanceDue > 0 && ["quality_check", "shipped", "out_for_delivery"].includes(o.status)) {
    out.push({ key: "balance", label: "Balance reminder", url: link([
      `${hello} A reminder about the balance for your True Furniture's order.`, ...head,
      balance, eta,
    ]) });
  }
  return out;
}
