import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ insert: vi.fn(), notify: vi.fn() }));
vi.mock("../src/lib/firebase-admin.server", () => ({ adminAddDoc: mocks.insert }));
vi.mock("@lovable.dev/email-js", () => ({ notifyOwner: mocks.notify }));
import { contactSchema, REQUEST_LABELS } from "../src/lib/contact-request";
import { saveContactRequest } from "../src/lib/contact-request.server";

const input = { full_name: "Test customer", phone: "9999999999", email: "customer@example.com", message: "Please help with my sofa" };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.insert.mockResolvedValue("saved-request");
  mocks.notify.mockResolvedValue({ sent: true });
});

it.each(["swatch", "consultation", "both"] as const)("saves and emails each %s request with its customer details", async (request_type) => {
  await expect(saveContactRequest(contactSchema.parse({ ...input, request_type }))).resolves.toEqual({ id: "saved-request" });
  expect(mocks.insert).toHaveBeenCalledWith("showroom_bookings", expect.objectContaining({ request_type, phone: input.phone, notes: `${REQUEST_LABELS[request_type]}\n${input.message}` }));
  expect(mocks.notify).toHaveBeenCalledOnce();
  expect(mocks.notify).toHaveBeenCalledWith(expect.objectContaining({ replyTo: input.email, text: expect.stringContaining(input.phone) }), expect.objectContaining({ idempotencyKey: "contact-request-saved-request" }));
  expect(mocks.insert.mock.invocationCallOrder[0]).toBeLessThan(mocks.notify.mock.invocationCallOrder[0]!);
});

it("keeps a saved request successful if its email is not sent", async () => {
  mocks.notify.mockResolvedValue({ sent: false, reason: "rate_limited" });
  await expect(saveContactRequest(contactSchema.parse(input))).resolves.toEqual({ id: "saved-request" });
});

it("stores a honeypot submission without emailing the owner", async () => {
  await saveContactRequest(contactSchema.parse({ ...input, trap: "bot" }));
  expect(mocks.insert).toHaveBeenCalledOnce();
  expect(mocks.notify).not.toHaveBeenCalled();
});

it("never sends an email if saving the request fails", async () => {
  mocks.insert.mockRejectedValue(new Error("save failed"));
  await expect(saveContactRequest(contactSchema.parse(input))).rejects.toThrow("save failed");
  expect(mocks.notify).not.toHaveBeenCalled();
});

it("rejects invalid request types, phones and reply addresses", () => {
  for (const invalid of [{ request_type: "arbitrary" }, { phone: "bad" }, { email: "bad\r\nBcc:another@example.com" }]) {
    expect(contactSchema.safeParse({ ...input, ...invalid }).success).toBe(false);
  }
});