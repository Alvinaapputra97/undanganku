export const mediaStorageProviders = ["local", "vercel_blob", "s3_compatible"] as const;
export type MediaStorageProvider = (typeof mediaStorageProviders)[number];
export type VercelBlobUploadMode = "client-token" | "presigned";

const localMediaFilenamePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|aac|m4a|mp3|ogg|wav|webm)$/i;

export function isLocalMediaFilename(value: string) {
  return localMediaFilenamePattern.test(value);
}

export function isLocalMediaUrl(value: string, kind?: "image" | "audio") {
  const prefix = "/api/media/local/";
  if (!value.startsWith(prefix)) return false;
  const filename = value.slice(prefix.length);
  if (!isLocalMediaFilename(filename)) return false;
  if (!kind) return true;

  const extension = filename.slice(filename.lastIndexOf(".")).toLowerCase();
  return kind === "image"
    ? [".jpg", ".png", ".webp"].includes(extension)
    : ![".jpg", ".png", ".webp"].includes(extension);
}
