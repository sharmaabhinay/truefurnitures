import { z } from "zod";

export const documentId = z.string().trim().min(1).max(128).regex(/^[A-Za-z0-9_-]+$/);
const note = z.string().trim().max(2000).nullable().optional();
export const welcomeEmailSchema = z.object({ email: z.string().trim().email().max(200), name: z.string().trim().max(120).nullable().optional() });
export const orderEmailSchema = z.object({ orderId: documentId });
export const statusEmailSchema = orderEmailSchema.extend({ status: z.enum(["confirmed", "in_production", "quality_check", "shipped", "out_for_delivery", "delivered", "cancelled", "refunded"]), note });
export const replyEmailSchema = z.object({ customerId: documentId, body: z.string().trim().min(1).max(2000) });
export const depositEmailSchema = orderEmailSchema.extend({ state: z.enum(["paid", "failed", "pending"]), reason: note });
export const quoteEmailSchema = z.object({ bookingId: documentId, status: z.enum(["answered", "follow_up", "reminder"]), note });

export function escapeEmailText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export function ownsNotificationOrder(userId: string, ownerId: unknown): boolean {
  return Boolean(userId) && ownerId === userId;
}