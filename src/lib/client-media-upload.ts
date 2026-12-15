import { upload, uploadPresigned } from "@vercel/blob/client";
import { sessionFetch } from "@/lib/session-fetch";
import type { MediaStorageProvider, VercelBlobUploadMode } from "@/lib/media-storage-types";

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

async function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

async function optimizeImage(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return file;

  const imageUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = imageUrl;
    await image.decode();

    const maxDimension = Math.max(image.naturalWidth, image.naturalHeight);
    if (!maxDimension) throw new Error("Ukuran gambar tidak valid.");
    if (file.size <= 350 * 1024 && maxDimension <= 1920) return file;

    const scale = Math.min(1, 1920 / maxDimension);
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Browser tidak dapat mengoptimalkan gambar.");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);

    let blob = await canvasToBlob(canvas, "image/webp", 0.82);
    if (!blob) throw new Error("Gambar gagal dioptimalkan.");
    if (blob.type !== "image/webp" && file.type === "image/jpeg") {
      const jpeg = await canvasToBlob(canvas, "image/jpeg", 0.82);
      if (jpeg?.type === "image/jpeg") blob = jpeg;
    }

    const extension = extensionByContentType[blob.type];
    if (!extension || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") || "foto";
    return new File([blob], `${name}${extension}`, {
      type: blob.type,
      lastModified: file.lastModified,
    });
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export async function uploadMediaFile(
  file: File,
  endpoint: string,
  provider: MediaStorageProvider,
  options: {
    vercelBlobUploadMode?: VercelBlobUploadMode;
    optimizeImage?: boolean;
  } = {},
) {
  const uploadFile = options.optimizeImage ? await optimizeImage(file) : file;
  let vercelBlobUploadMode = options.vercelBlobUploadMode ?? "client-token";
  if (provider === "vercel_blob" && !options.vercelBlobUploadMode) {
    const accessResponse = await sessionFetch(endpoint, { method: "GET", cache: "no-store" });
    if (!accessResponse.ok) {
      const result = await accessResponse.json() as { error?: unknown };
      throw new Error(typeof result.error === "string" ? result.error : "Akses upload ditolak.");
    }
    vercelBlobUploadMode =
      accessResponse.headers.get("x-vercel-blob-upload-mode") === "presigned"
        ? "presigned"
        : "client-token";
  }

  if (provider === "vercel_blob") {
    const extension = extensionByContentType[uploadFile.type];
    if (!extension) throw new Error("Format media tidak didukung.");

    const uploadBlob = vercelBlobUploadMode === "presigned" ? uploadPresigned : upload;
    const blob = await uploadBlob(
      `uploads/${crypto.randomUUID()}${extension}`,
      uploadFile,
      {
        access: "public",
        handleUploadUrl: endpoint,
        contentType: uploadFile.type,
        multipart: uploadFile.size > 8 * 1024 * 1024,
      },
    );
    return blob.url;
  }

  if (provider === "s3_compatible") {
    if (!extensionByContentType[uploadFile.type]) throw new Error("Format media tidak didukung.");

    const response = await sessionFetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentType: uploadFile.type, size: uploadFile.size }),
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
    formData.set("file", uploadFile);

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
  formData.set("file", uploadFile);
  const response = await sessionFetch(endpoint, { method: "POST", body: formData });
  const result = await response.json() as { error?: unknown; url?: unknown };
  if (!response.ok || typeof result.url !== "string") {
    throw new Error(typeof result.error === "string" ? result.error : "Media gagal diunggah.");
  }
  return result.url;
}
