import { describe, expect, it } from "vitest";
import { newsletterSchema, subscriberKey } from "../src/lib/newsletter";
import { checkoutInputSchema, checkoutLineSchema, priceCheckoutLine } from "../src/lib/checkout-security";
import { depositEmailSchema, escapeEmailText, ownsNotificationOrder } from "../src/lib/notification-security";
import { safeInternalDestination } from "../src/lib/safe-navigation";
import { csvCell } from "../src/lib/export";
import { orderHtml, welcomeHtml, depositStatusHtml, statusHtml } from "../src/lib/email-templates";
import { manufacturerInputSchema } from "../src/lib/manufacturer-schema";

const brand = { brand_name: "True Furniture", tagline: "Furniture", cities: "Indore", phone: "123", whatsapp: "91123", email: "store@example.com", address: "Indore" };
const input = { sofa_id: "sofa1", sofa_snapshot: { quantity: 2 }, fabric_snapshot: { name: "Velvet" }, size_snapshot: { label: null, color: null }, addons_snapshot: [], delivery_city: "Indore", delivery_address: "10 Test Street", phone: "9876543210" };
const sofa = { is_published: true, base_price: 68000, name: "Malwa Modular", slug: "malwa", product_options: { fabrics: [{ name: "Velvet", priceAdjust: 5000 }] } };

describe("security boundaries", () => {
  it("drops unapproved manufacturer fields and bounds payout values", () => {
    expect(manufacturerInputSchema.parse({ data: { company: "Workshop", admin_role: true } }).data).toEqual({ company: "Workshop" });
    expect(manufacturerInputSchema.safeParse({ data: { company: "Workshop", payout_agreed: -1 } }).success).toBe(false);
  });
  it("deduplicates normalized popup emails across repeated submissions", async () => {
    const parsed = newsletterSchema.parse({ email: " Shopper@Example.COM ", city: "Indore" });
    expect(parsed.email).toBe("shopper@example.com");
    expect(await subscriberKey(parsed.email)).toBe(await subscriberKey("shopper@example.com"));
    expect(await subscriberKey("another@example.com")).not.toBe(await subscriberKey(parsed.email));
  });
  it("rejects invalid and oversized subscription data on the server schema", () => {
    expect(newsletterSchema.safeParse({ email: "broken", city: "Indore" }).success).toBe(false);
    expect(newsletterSchema.safeParse({ email: "a".repeat(195) + "@example.com", city: "Indore" }).success).toBe(false);
    expect(newsletterSchema.safeParse({ email: "a@example.com", city: "Indore", discount_code: "FREE" }).success).toBe(false);
  });
  it("calculates totals from the catalogue and discards caller prices and extra fields", () => {
    const parsed = checkoutLineSchema.parse({ ...input, subtotal: 1, total: 1, deposit_paid: 999999, status: "delivered", manufacturer_id: "attacker", sofa_snapshot: { quantity: 2, unit_price: 1, name: "Fake" } });
    const priced = priceCheckoutLine(parsed, sofa);
    expect(priced.subtotal).toBe(146000);
    expect(priced.sofa_snapshot.unit_price).toBe(73000);
    expect(priced.sofa_snapshot.name).toBe("Malwa Modular");
    expect(priced).not.toHaveProperty("deposit_paid");
    expect(priced).not.toHaveProperty("manufacturer_id");
  });
  it("rejects unavailable sofas and invented variants", () => {
    const line = checkoutLineSchema.parse(input);
    expect(() => priceCheckoutLine(line, { ...sofa, is_published: false })).toThrow("unavailable");
    expect(() => priceCheckoutLine({ ...line, fabric_snapshot: { name: "Free fabric" } }, sofa)).toThrow("Fabric unavailable");
  });
  it("bounds order quantities and arrays", () => {
    expect(checkoutLineSchema.safeParse({ ...input, sofa_snapshot: { quantity: 0 } }).success).toBe(false);
    expect(checkoutLineSchema.safeParse({ ...input, sofa_snapshot: { quantity: 11 } }).success).toBe(false);
    expect(checkoutInputSchema.safeParse({ code: null, checkoutId: "73c7ea01-8cef-41b7-a8c2-632b23f41339", orders: Array(51).fill(input) }).success).toBe(false);
  });
  it("denies notification access to another customer's order", () => {
    expect(ownsNotificationOrder("customer-a", "customer-b")).toBe(false);
    expect(ownsNotificationOrder("customer-a", "customer-a")).toBe(true);
    expect(depositEmailSchema.safeParse({ orderId: "../../orders", state: "paid" }).success).toBe(false);
  });
  it("blocks external redirect normalization tricks", () => {
    for (const value of ["//evil.example", "/\\evil.example", "/%5cevil.example", "/%2f%2fevil.example", "https://evil.example", "/\nevil.example"]) expect(safeInternalDestination(value)).toBeNull();
    expect(safeInternalDestination("/dashboard?tab=orders")).toBe("/dashboard?tab=orders");
  });
  it("neutralizes spreadsheet formulas in exported customer fields", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("  +SUM(1)")).toBe("'  +SUM(1)");
    expect(csvCell("@SUM(1)")).toBe("'@SUM(1)");
    expect(csvCell("Customer")).toBe("Customer");
  });
  it("escapes malicious names, products and notes in all email families", () => {
    const attack = '<img/src=x/onerror=alert(1)>';
    expect(escapeEmailText(attack)).toBe("&lt;img/src=x/onerror=alert(1)&gt;");
    const emails = [welcomeHtml(brand, attack), orderHtml(brand, { id: "order1", total: 68000, deposit_paid: 13600, balance_due: 54400, name: attack, item: attack }), statusHtml(brand, { orderId: "order1", orderNumber: "TF-1", status: "confirmed", note: attack }), depositStatusHtml(brand, { orderId: "order1", orderNumber: "TF-1", state: "failed", amount: 13600, reason: attack })];
    for (const email of emails) { expect(email).not.toContain(attack); expect(email).toContain("&lt;img/src=x/onerror=alert(1)&gt;"); }
  });
});