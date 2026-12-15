import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireFirebaseAuth } from "@/lib/auth/firebase-auth-middleware";
import { canUploadToFolder } from "@/lib/upload-access";
import { approvedImport, mediaMime, readBoundedMedia } from "@/lib/import-security";

async function uploadRole(role: string, uid: string): Promise<string> {
  if (role === "admin" || role === "staff") return role;
  const { adminGetDoc } = await import("@/lib/firebase-admin.server");
  const row = await adminGetDoc("user_roles", uid);
  return typeof row?.["role"] === "string" ? row["role"] : role;
}

function cloudinaryCreds() {
  const cloudName = process.env["CLOUDINARY_CLOUD_NAME"];
  const apiKey = process.env["CLOUDINARY_API_KEY"];
  const apiSecret = process.env["CLOUDINARY_API_SECRET"];
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary is not configured on the server");
  }
  return { cloudName, apiKey, apiSecret };
}

async function sha1Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Returns a short-lived Cloudinary upload signature so the browser can upload directly. */
export const signCloudinaryUpload = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .validator((data) =>
    z
      .object({
        folder: z.string().min(1).max(120),
        resourceType: z.enum(["image", "raw", "video", "auto"]).default("auto"),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const role = data.folder === "orders/references" ? context.role : await uploadRole(context.role, context.userId);
    if (!canUploadToFolder(role, data.folder)) throw new Error("Only staff can upload library files");
    const { cloudName, apiKey, apiSecret } = cloudinaryCreds();
    const timestamp = Math.floor(Date.now() / 1000);
    const params = `folder=${data.folder}&timestamp=${timestamp}`;
    const signature = await sha1Hex(params + apiSecret);
    return { cloudName, apiKey, timestamp, signature, folder: data.folder, resourceType: data.resourceType };
  });

/**
 * Imports validated, bounded media from approved CDNs without following redirects.
 */
export const uploadFromUrl = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .validator((data) =>
    z
      .object({
        url: z.string().url().max(2000),
        folder: z.string().min(1).max(120),
        resourceType: z.enum(["image", "raw", "video", "auto"]).default("auto"),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const role = await uploadRole(context.role, context.userId);
    if (role !== "admin" && role !== "staff") throw new Error("Only staff can import files");
    const source = approvedImport(data.url);
    if (data.resourceType !== "auto" && data.resourceType !== source.kind) throw new Error("The requested media type does not match the link");
    const download = await fetch(source.url, { redirect: "manual", signal: AbortSignal.timeout(30000) });
    const bytes = await readBoundedMedia(download, source.limit);
    const mime = mediaMime(bytes, source.kind);
    const { cloudName, apiKey, apiSecret } = cloudinaryCreds();
    const timestamp = Math.floor(Date.now() / 1000);
    const params = `folder=${data.folder}&timestamp=${timestamp}`;
    const signature = await sha1Hex(params + apiSecret);
    const form = new FormData();
    form.append("file", new Blob([bytes as BlobPart], { type: mime }), source.kind === "image" ? "imported-image" : "imported-video");
    form.append("api_key", apiKey);
    form.append("timestamp", String(timestamp));
    form.append("signature", signature);
    form.append("folder", data.folder);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${source.kind}/upload`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(60000),
    });
    const json = (await res.json().catch(() => ({}))) as {
      secure_url?: string;
      public_id?: string;
      bytes?: number;
      resource_type?: string;
      error?: { message?: string };
    };
    if (!res.ok || !json.secure_url) {
      throw new Error(json.error?.message ?? `Import failed (HTTP ${res.status})`);
    }
    return {
      url: json.secure_url,
      publicId: json.public_id ?? "",
      size: json.bytes ?? 0,
      kind: json.resource_type ?? data.resourceType,
    };
  });
