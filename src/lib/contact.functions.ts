import { createServerFn } from "@tanstack/react-start";
import { contactSchema } from "./contact-request";

/**
 * Public contact form. Saved on the server so the request never depends on the
 * visitor's browser keeping a live database connection open.
 */
export const submitContactRequest = createServerFn({ method: "POST" })
  .inputValidator((data) => contactSchema.parse(data))
  .handler(async ({ data }) => {
    const { saveContactRequest } = await import("./contact-request.server");
    return saveContactRequest(data);
  });
