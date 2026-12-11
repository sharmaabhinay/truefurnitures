import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireFirebaseAuth } from "./auth/firebase-auth-middleware";

export const syncVerifiedPhone = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((input: unknown) => z.object({ phone: z.string().max(20).regex(/^\+?[0-9]{10,15}$/) }).parse(input))
  .handler(async ({ data, context }) => {
    const { adminLookupUser, adminSetDoc } = await import("./firebase-admin.server");
    const { sameVerifiedPhone } = await import("./phone-verification.server");
    const identity = await adminLookupUser(context.userId);
    if (!identity?.phone || !sameVerifiedPhone(identity.phone, data.phone)) throw new Error("This mobile number has not been verified on your account.");
    await adminSetDoc("profiles", context.userId, { phone: identity.phone, phone_verified: true, phone_verified_at: new Date().toISOString() });
    return { phone: identity.phone };
  });