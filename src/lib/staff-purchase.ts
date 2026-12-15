export const STAFF_PURCHASE_ERROR = "Staff accounts cannot place personal orders or redeem customer coupons. Use the staff order workflow for customer orders.";

export function isPurchaseStaff(claimRole: string, rows: ReadonlyArray<Record<string, unknown>>): boolean {
  const privileged = (role: unknown) => role === "admin" || role === "staff";
  return privileged(claimRole) || rows.some(row => privileged(row['role']) || (Array.isArray(row['roles']) && row['roles'].some(privileged)));
}