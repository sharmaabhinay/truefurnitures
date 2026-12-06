import { z } from "zod";
import { formatINR } from "./format";

export const whatsappOrderRequestSchema = z.object({
  sofaId: z.string().trim().min(1, "Please choose a sofa"),
  fabric: z.string().trim().min(1, "Enter your preferred fabric").max(80),
  size: z.string().trim().max(80).optional().default(""),
  quantity: z.number().int().min(1, "Quantity must be at least 1").max(10, "Maximum 10 units per request"),
  fullName: z.string().trim().min(2, "Enter your full name").max(80),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile"),
  city: z.enum(["Indore", "Ujjain"]),
  address: z.string().trim().max(240).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
});

export type WhatsappOrderRequestInput = z.infer<typeof whatsappOrderRequestSchema>;

export type WhatsappOrderSummary = {
  orderNumber: string;
  sofaName: string;
  fabric?: string | null;
  size?: string | null;
  quantity: number;
  total: number;
  fullName?: string | null;
  city?: string | null;
  notes?: string | null;
};

export function buildWhatsappOrderUrl(brandWhatsapp: string, order: WhatsappOrderSummary): string | null {
  const digits = brandWhatsapp.replace(/\D/g, "");
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  const lines = [
    `Hello True Furniture's! I'd like to confirm my order request.`,
    `Order #: ${order.orderNumber}`,
    `Sofa: ${order.sofaName}${order.quantity > 1 ? ` × ${order.quantity}` : ""}`,
    order.fabric ? `Fabric: ${order.fabric}` : "",
    order.size ? `Size: ${order.size}` : "",
    order.total > 0 ? `Estimated Total: ${formatINR(order.total)}` : "",
    order.fullName ? `Name: ${order.fullName}` : "",
    order.city ? `City: ${order.city}` : "",
    order.notes ? `Notes: ${order.notes}` : "",
  ].filter(Boolean);
  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function formatOrderNumber(): string {
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `TF-${rand}`;
}