import { expect, it, vi, beforeEach } from "vitest";
import { isPurchaseStaff, STAFF_PURCHASE_ERROR } from "../src/lib/staff-purchase";
const reads = vi.hoisted(() => ({ doc: vi.fn(), query: vi.fn() }));
vi.mock("../src/lib/firebase-admin.server", () => ({ adminGetDoc: reads.doc, adminQuery: reads.query }));
import { requireCustomerPurchase } from "../src/lib/staff-purchase.server";
beforeEach(() => { vi.resetAllMocks(); reads.doc.mockResolvedValue(null); reads.query.mockResolvedValue([]); });
it("denies personal purchasing for staff and admin claims", async () => {
  for (const role of ["staff", "admin"]) await expect(requireCustomerPurchase("staff-user", role)).rejects.toThrow(STAFF_PURCHASE_ERROR);
});
it("denies stale customer claims when trusted role records grant staff", async () => {
  reads.doc.mockResolvedValue({ role: "staff" });
  await expect(requireCustomerPurchase("staff-user", "user")).rejects.toThrow(STAFF_PURCHASE_ERROR);
  reads.doc.mockResolvedValue(null); reads.query.mockResolvedValue([{ user_id: "staff-user", roles: ["admin"] }]);
  await expect(requireCustomerPurchase("staff-user", "user")).rejects.toThrow(STAFF_PURCHASE_ERROR);
});
it("allows customers without management roles", async () => {
  expect(isPurchaseStaff("user", [{ role: "customer" }])).toBe(false);
  await expect(requireCustomerPurchase("customer-user", "user")).resolves.toBeUndefined();
});
it("fails closed when trusted role reads fail", async () => {
  reads.query.mockRejectedValue(new Error("database unavailable"));
  await expect(requireCustomerPurchase("unknown-user", "user")).rejects.toThrow("database unavailable");
});