import { upload, uploadPresigned } from "@vercel/blob/client";
import { sessionFetch } from "@/lib/session-fetch";
import type { MediaStorageProvider } from "@/lib/media-storage-types";

const extensionByContentType: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "audio/aac": ".aac",
  "audio/mp4": ".m4a",
  "audio/mpeg": ".mp3",
  "audio/ogg": ".ogg",
  "audio/wav": ".wav",
  "audio/webm": ".webm",
  "audio/x-m4a": ".m4a",
  "audio/x-wav": ".wav",
};

function isStringRecord(value: unknown): value is Record<string, string> {
  return typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((item) => typeof item === "string");
}

export async function uploadMediaFile(
  file: File,
  endpoint: string,
  provider: MediaStorageProvider,
) {
  let vercelBlobUploadMode: "client-token" | "presigned" = "client-token";
  if (provider !== "local") {
    const accessResponse = await sessionFetch(endpoint, { method: "GET", cache: "no-store" });
    if (!accessResponse.ok) {
      const result = await accessResponse.json() as { error?: unknown };
      throw new Error(typeof result.error === "string" ? result.error : "Akses upload ditolak.");
    }
    if (provider === "vercel_blob") {
      vercelBlobUploadMode =
        accessResponse.headers.get("x-vercel-blob-upload-mode") === "presigned"
          ? "presigned"
          : "client-token";
    }
  }

  if (provider === "vercel_blob") {
    const extension = extensionByContentType[file.type];
    if (!extension) throw new Error("Format media tidak didukung.");

    const uploadBlob = vercelBlobUploadMode === "presigned" ? uploadPresigned : upload;
    const blob = await uploadBlob(
      `uploads/${crypto.randomUUID()}${extension}`,
      file,
      {
        access: "public",
        handleUploadUrl: endpoint,
        contentType: file.type,
        multipart: file.size > 8 * 1024 * 1024,
      },
    );
    return blob.url;
  }

  if (provider === "s3_compatible") {
    if (!extensionByContentType[file.type]) throw new Error("Format media tidak didukung.");

    const response = await sessionFetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentType: file.type, size: file.size }),
    });
    const result = await response.json() as {
      error?: unknown;
      uploadUrl?: unknown;
      fields?: unknown;
      mediaUrl?: unknown;
    };
    if (!response.ok) {
      throw new Error(typeof result.error === "string" ? result.error : "Upload media gagal disiapkan.");
    }
    if (
      typeof result.uploadUrl !== "string" ||
      typeof result.mediaUrl !== "string" ||
      !isStringRecord(result.fields)
    ) {
      throw new Error("Respons upload S3-compatible tidak valid.");
    }

    const uploadUrl = new URL(result.uploadUrl);
    if (uploadUrl.protocol !== "https:") throw new Error("URL upload S3-compatible tidak aman.");
    const formData = new FormData();
    for (const [key, value] of Object.entries(result.fields)) {
      formData.set(key, value);
    }
    formData.set("file", file);

    let uploadResponse: Response;
    try {
      uploadResponse = await fetch(uploadUrl, { method: "POST", body: formData });
    } catch {
      throw new Error("Bucket tidak dapat dijangkau. Periksa konfigurasi CORS dan URL publik.");
    }
    if (!uploadResponse.ok) {
      throw new Error(
        `Upload ke bucket gagal (${uploadResponse.status}). Periksa izin publik dan CORS bucket.`,
      );
    }
    return result.mediaUrl;
  }

  const formData = new FormData();
  formData.set("file", file);
  const response = await sessionFetch(endpoint, { method: "POST", body: formData });
  const result = await response.json() as { error?: unknown; url?: unknown };
  if (!response.ok || typeof result.url !== "string") {
    throw new Error(typeof result.error === "string" ? result.error : "Media gagal diunggah.");
  }
  return result.url;
}
