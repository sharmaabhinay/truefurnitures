export const IMAGE_IMPORT_LIMIT = 20 * 1024 * 1024;
export const VIDEO_IMPORT_LIMIT = 100 * 1024 * 1024;

export function approvedImport(url: string): { url: string; kind: "image" | "video"; limit: number } {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port) throw new Error("Use an HTTPS Cloudinary or Unsplash media link");
  let kind: "image" | "video";
  if (parsed.hostname === "images.unsplash.com") kind = "image";
  else if (parsed.hostname === "res.cloudinary.com" && /^\/[^/]+\/(image|video)\/upload\//.test(parsed.pathname)) kind = parsed.pathname.includes("/video/upload/") ? "video" : "image";
  else throw new Error("Only Cloudinary media and Unsplash photos can be imported");
  parsed.hash = "";
  return { url: parsed.href, kind, limit: kind === "image" ? IMAGE_IMPORT_LIMIT : VIDEO_IMPORT_LIMIT };
}

export function mediaMime(bytes: Uint8Array, kind: "image" | "video"): string {
  const text = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));
  if (kind === "image") {
    if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
    if (text(0, 8) === "\x89PNG\r\n\x1a\n") return "image/png";
    if (text(0, 6) === "GIF87a" || text(0, 6) === "GIF89a") return "image/gif";
    if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "image/webp";
  } else {
    if (text(4, 8) === "ftyp") return "video/mp4";
    if (bytes[0] === 26 && bytes[1] === 69 && bytes[2] === 223 && bytes[3] === 163) return "video/webm";
  }
  throw new Error("The link must contain a supported photo or video, not a document or executable");
}

export async function readBoundedMedia(response: Response, limit: number): Promise<Uint8Array> {
  if (!response.ok || !response.body) throw new Error("The media link could not be downloaded");
  if (Number(response.headers.get("content-length")) > limit) { await response.body.cancel(); throw new Error("The media exceeds the import size limit"); }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.byteLength;
      if (size > limit) throw new Error("The media exceeds the import size limit");
      chunks.push(next.value);
    }
  } finally { await reader.cancel(); }
  if (size === 0) throw new Error("The media file is empty");
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}