import { z } from "zod";
import { documentId } from "./notification-security";

const text = z.string().trim().max(2000);
const date = z.string().max(40);
const amount = z.number().finite().nonnegative().max(100000000);
export const manufacturerInputSchema = z.object({
  id: documentId.optional(),
  data: z.object({
    company: z.string().trim().min(1).max(120), contact_name: z.string().trim().max(120),
    phone: z.string().max(20), email: z.string().max(200).email().or(z.literal("")),
    location: text, specialities: text, notes: text, partner_since: date,
    status: z.enum(["active", "ended"]), ended_at: date, end_reason: text,
    products_delivered: z.number().int().nonnegative().max(1000000), payout_agreed: amount,
    deals: z.array(z.object({ title: z.string().trim().min(1).max(120), value: amount, start: date.optional(), end: date.optional() })).max(500),
    payments: z.array(z.object({ amount, date, note: text.optional() })).max(1000),
    deleted_at: date.nullable(),
  }).partial(),
}).refine(v => Boolean(v.id || v.data.company), "Company name is required");