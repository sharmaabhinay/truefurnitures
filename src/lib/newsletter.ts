import { z } from "zod";

export const newsletterSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  city: z.enum(["Indore", "Ujjain", "Other"]),
}).strict();

/** Stable private document key; the email is never returned by the endpoint. */
export async function subscriberKey(email: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email.trim().toLowerCase()));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
}