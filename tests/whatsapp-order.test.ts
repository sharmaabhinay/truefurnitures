import { describe, expect, it } from "vitest";
import { buildWhatsappOrderUrl, whatsappOrderRequestSchema } from "@/lib/whatsapp-order";

const base = { sofaId: "s1", fabric: "Velvet", quantity: 1, fullName: "Aarav Sharma", phone: "9876543210", city: "Indore" as const };

describe("WhatsApp order request", () => {
  it("accepts a valid request", () => {
    expect(whatsappOrderRequestSchema.safeParse(base).success).toBe(true);
  });
  it("rejects an invalid Indian mobile", () => {
    expect(whatsappOrderRequestSchema.safeParse({ ...base, phone: "12345" }).success).toBe(false);
  });
  it("rejects cities outside Indore and Ujjain", () => {
    expect(whatsappOrderRequestSchema.safeParse({ ...base, city: "Bhopal" }).success).toBe(false);
  });
  it("prefills the order number and sofa in the WhatsApp message", () => {
    const url = buildWhatsappOrderUrl("+91 77738 96496", { orderNumber: "TF-42109", sofaName: "The Malwa Modular", quantity: 1, total: 68500 });
    expect(url?.startsWith("https://wa.me/917773896496?text=")).toBe(true);
    const text = decodeURIComponent(url!.split("?text=")[1] ?? "");
    expect(text).toContain("TF-42109");
    expect(text).toContain("The Malwa Modular");
  });
  it("returns null for an invalid business number", () => {
    expect(buildWhatsappOrderUrl("abc", { orderNumber: "TF-1", sofaName: "X", quantity: 1, total: 1 })).toBeNull();
  });
});
