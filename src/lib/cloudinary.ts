import "server-only";

import { createHmac } from "node:crypto";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export class CloudinaryConfigurationError extends Error {}
export class CloudinaryUploadError extends Error {}

export async function uploadThemeImage(file: File, folder: string) {
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    throw new CloudinaryUploadError("Ukuran gambar maksimal 5 MB.");
  }
  if (!allowedTypes.has(file.type)) {
    throw new CloudinaryUploadError("Gunakan gambar JPG, PNG, atau WebP.");
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new CloudinaryConfigurationError("Konfigurasi Cloudinary belum lengkap.");
  }

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHmac("sha1", apiSecret)
    .update(`folder=${folder}&timestamp=${timestamp}`)
    .digest("hex");
  const data = new FormData();
  data.set("file", file);
  data.set("api_key", apiKey);
  data.set("timestamp", timestamp);
  data.set("folder", folder);
  data.set("signature", signature);

  let response: Response;
  try {
    response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
      { method: "POST", body: data },
    );
  } catch (error) {
    console.error("Could not reach Cloudinary:", error);
    throw new CloudinaryUploadError("Cloudinary tidak dapat dijangkau.");
  }

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    result = null;
  }
  if (!response.ok || !result || typeof result !== "object" || !("secure_url" in result)) {
    console.error("Cloudinary image upload failed with status:", response.status);
    throw new CloudinaryUploadError("Cloudinary gagal mengunggah gambar.");
  }

  const secureUrl = result.secure_url;
  if (
    typeof secureUrl !== "string" ||
    !secureUrl.startsWith(`https://res.cloudinary.com/${cloudName}/`)
  ) {
    throw new CloudinaryUploadError("Cloudinary mengembalikan alamat gambar yang tidak valid.");
  }
  return secureUrl;
}

export function isCloudinaryImageUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      Boolean(process.env.CLOUDINARY_CLOUD_NAME) &&
      url.pathname.startsWith(`/${process.env.CLOUDINARY_CLOUD_NAME}/`);
  } catch {
    return false;
  }
}
