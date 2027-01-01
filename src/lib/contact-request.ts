import { z } from "zod";

export const REQUEST_LABELS = {
  swatch: "Swatch / sample request",
  consultation: "In-home consultation request",
  both: "Samples and consultation request",
} as const;

export const contactSchema = z.object({
  full_name: z.string().trim().min(1).max(120),
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,20}$/),
  email: z.string().trim().max(200).email().or(z.literal("")),
  message: z.string().trim().max(2000),
  request_type: z.enum(["swatch", "consultation", "both"]).default("consultation"),
  trap: z.string().max(200).default(""),
});

export type ContactRequest = z.infer<typeof contactSchema>;