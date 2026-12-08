import { describe, expect, it } from "vitest";
import { DEPOSIT_PAID_STATUS, buildSlotConfirmationUrl } from "@/lib/deposit-build";

describe("deposit paid moves order to Build", () => {
  it("uses the In Production (Build) stage", () => {
    expect(DEPOSIT_PAID_STATUS).toBe("in_production");
  });
  it("prefills a WhatsApp slot confirmation to the customer's Indian number", () => {
    const url = buildSlotConfirmationUrl("98765 43210", { orderNumber: "TF-79376", sofaName: "The Malwa Modular", depositPaid: 27200, balanceDue: 108800 });
    expect(url?.startsWith("https://wa.me/919876543210?text=")).toBe(true);
    const text = decodeURIComponent(url!.split("?text=")[1] ?? "");
    expect(text).toContain("TF-79376");
    expect(text).toContain("₹27,200");
    expect(text).toContain("₹1,08,800");
  });
  it("returns no link for an invalid phone", () => {
    expect(buildSlotConfirmationUrl("12345", { orderNumber: "TF-1", sofaName: "X", depositPaid: 1, balanceDue: 1 })).toBeNull();
  });
});
