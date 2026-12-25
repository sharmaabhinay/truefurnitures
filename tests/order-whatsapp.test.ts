import { describe, expect, it } from "vitest";
import { orderUpdateTemplates } from "@/lib/order-whatsapp";

const base = { orderNumber: "TF-79376", sofaName: "The Malwa Modular", balanceDue: 108800, customerName: "Riya", city: "Indore", eta: "2027-01-10" };
const text = (url: string) => decodeURIComponent(url.split("?text=")[1] ?? "");

describe("order WhatsApp update templates", () => {
  it("offers only a workshop update while the sofa is being built", () => {
    const list = orderUpdateTemplates("98765 43210", { ...base, status: "in_production" });
    expect(list.map((t) => t.key)).toEqual(["progress"]);
    expect(list[0]?.url.startsWith("https://wa.me/919876543210?text=")).toBe(true);
    expect(text(list[0]?.url ?? "")).toContain("TF-79376");
    expect(text(list[0]?.url ?? "")).toContain("In Production");
  });
  it("offers dispatch and the recorded balance once shipped", () => {
    const list = orderUpdateTemplates("9876543210", { ...base, status: "shipped" });
    expect(list.map((t) => t.key)).toEqual(["delivery", "balance"]);
    expect(text(list[0]?.url ?? "")).toContain("dispatched to Indore");
    expect(text(list[1]?.url ?? "")).toContain("₹1,08,800");
  });
  it("never reminds about a balance that is not owed", () => {
    const list = orderUpdateTemplates("9876543210", { ...base, balanceDue: 0, status: "out_for_delivery" });
    expect(list.map((t) => t.key)).toEqual(["delivery"]);
    expect(text(list[0]?.url ?? "")).not.toContain("Balance");
  });
  it("offers nothing before the build, after delivery or without a valid phone", () => {
    expect(orderUpdateTemplates("9876543210", { ...base, status: "pending_deposit" })).toEqual([]);
    expect(orderUpdateTemplates("9876543210", { ...base, status: "delivered" })).toEqual([]);
    expect(orderUpdateTemplates("12345", { ...base, status: "shipped" })).toEqual([]);
  });
});
