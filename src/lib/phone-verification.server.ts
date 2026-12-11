import { adminGetDoc, adminLookupUser } from "./firebase-admin.server";

export function sameVerifiedPhone(recorded: string | null | undefined, supplied: string): boolean {
  const digits = supplied.replace(/\D/g, "");
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return Boolean(recorded) && recorded?.replace(/\D/g, "") === normalized;
}

export async function requireCheckoutPhone(uid: string, phone: string): Promise<void> {
  const settings = await adminGetDoc("site_settings", "default");
  if (settings?.["require_phone_verification"] !== true) return;
  const identity = await adminLookupUser(uid);
  if (!sameVerifiedPhone(identity?.phone, phone)) throw new Error("Verify this mobile number with OTP before ordering.");
}