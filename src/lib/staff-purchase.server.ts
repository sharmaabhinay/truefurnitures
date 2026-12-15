import { adminGetDoc, adminQuery } from "./firebase-admin.server";
import { isPurchaseStaff, STAFF_PURCHASE_ERROR } from "./staff-purchase";

/** Trusted staff identity, not editable profile flags, separates personal purchases. */
export async function requireCustomerPurchase(uid: string, claimRole = "user"): Promise<void> {
  if (isPurchaseStaff(claimRole, [])) throw new Error(STAFF_PURCHASE_ERROR);
  const [direct, assigned] = await Promise.all([
    adminGetDoc("user_roles", uid),
    adminQuery("user_roles", [{ field: "user_id", value: uid }]),
  ]);
  if (isPurchaseStaff(claimRole, direct ? [direct, ...assigned] : assigned)) throw new Error(STAFF_PURCHASE_ERROR);
}