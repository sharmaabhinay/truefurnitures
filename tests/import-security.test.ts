import { expect, it } from "vitest";
import { approvedImport, IMAGE_IMPORT_LIMIT, VIDEO_IMPORT_LIMIT, mediaMime, readBoundedMedia } from "../src/lib/import-security";

it("allows Cloudinary images/videos and Unsplash photos with concrete size limits", () => {
  expect(approvedImport("https://images.unsplash.com/photo-123?w=1000").limit).toBe(20 * 1024 * 1024);
  expect(approvedImport("https://res.cloudinary.com/store/image/upload/sofa.jpg").limit).toBe(IMAGE_IMPORT_LIMIT);
  expect(approvedImport("https://res.cloudinary.com/store/video/upload/sofa.mp4")).toMatchObject({ kind: "video", limit: VIDEO_IMPORT_LIMIT });
  expect(VIDEO_IMPORT_LIMIT).toBe(100 * 1024 * 1024);
});
it("rejects unapproved hosts, credentials, ports and raw files", () => {
  for (const url of ["http://images.unsplash.com/a", "https://127.0.0.1/a", "https://res.cloudinary.com.evil.test/a", "https://user@images.unsplash.com/a", "https://images.unsplash.com:444/a", "https://res.cloudinary.com/store/raw/upload/a", "https://unsplash.com/photos/a"]) expect(() => approvedImport(url)).toThrow();
});
it("rejects HTML and SVG masquerading as photos", () => {
  expect(() => mediaMime(new TextEncoder().encode("<svg onload='alert(1)'/>"), "image")).toThrow();
  expect(() => mediaMime(new TextEncoder().encode("<html>not media</html>"), "video")).toThrow();
  expect(mediaMime(new Uint8Array([255, 216, 255, 0]), "image")).toBe("image/jpeg");
});
it("bounds actual downloaded bytes even without a content-length header", async () => {
  await expect(readBoundedMedia(new Response(new Uint8Array(5)), 4)).rejects.toThrow("size limit");
  expect(await readBoundedMedia(new Response(new Uint8Array([1, 2, 3])), 4)).toEqual(new Uint8Array([1, 2, 3]));
});