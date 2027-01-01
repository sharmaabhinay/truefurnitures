import { notifyOwner } from "@lovable.dev/email-js";
import { adminAddDoc } from "./firebase-admin.server";
import { REQUEST_LABELS, type ContactRequest } from "./contact-request";
import { SITE_ORIGIN } from "./site-url";

export async function saveContactRequest(data: ContactRequest) {
  const now = new Date().toISOString();
  const label = REQUEST_LABELS[data.request_type];
  const id = await adminAddDoc("showroom_bookings", {
    status: "pending",
    source: "contact_form",
    request_type: data.request_type,
    full_name: data.full_name,
    phone: data.phone,
    email: data.email || null,
    notes: `${label}${data.message ? `\n${data.message}` : ""}`,
    party_size: 1,
    showroom_id: null,
    preferred_date: now.slice(0, 10),
    preferred_time: now.slice(11, 16),
    created_at: now,
  });
  if (!data.trap) {
    await notifyOwner({
      subject: `New ${label.toLowerCase()} — True Furniture's`,
      text: `${label}\n\nName: ${data.full_name}\nPhone: ${data.phone}\nEmail: ${data.email || "Not provided"}\n\nCustomer message:\n${data.message || "No additional message"}\n\nRequest reference: ${id}\nSubmitted: ${now}\nReview in the admin enquiries: ${SITE_ORIGIN}/admin`,
      ...(data.email ? { replyTo: data.email } : {}),
    }, {
      apiKey: process.env["LOVABLE_API_KEY"],
      idempotencyKey: `contact-request-${id}`,
    });
  }
  return { id };
}