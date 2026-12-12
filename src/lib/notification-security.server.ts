import { adminGetDoc, adminLookupUser } from "./firebase-admin.server";
import { ownsNotificationOrder } from "./notification-security";

/** Use the current protected role record, never a role supplied by the caller. */
export async function requireNotificationStaff(uid: string): Promise<void> {
  const row = await adminGetDoc("user_roles", uid);
  if (row?.["role"] !== "admin" && row?.["role"] !== "staff") throw new Error("Forbidden");
}

export async function requireNotificationOrder(uid: string, orderId: string, state: string): Promise<void> {
  const order = await adminGetDoc("orders", orderId);
  if (!order || !ownsNotificationOrder(uid, order["user_id"])) throw new Error("Order unavailable");
  if (state !== "paid" || Number(order["deposit_paid"]) < Math.round(Number(order["total"]) * 0.2) || Number(order["deposit_paid"]) <= 0) {
    throw new Error("Payment notification requires a recorded deposit");
  }
}

export async function verifiedNotificationEmail(uid: string): Promise<string | null> {
  const identity = await adminLookupUser(uid);
  return identity?.emailVerified ? identity.email : null;
}