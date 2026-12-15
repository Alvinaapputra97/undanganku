import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { issueSignedToken } from "@vercel/blob";
import { S3Client } from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import {
  handleUpload,
  handleUploadPresigned,
  type HandleUploadBody,
  type HandleUploadPresignedBody,
} from "@vercel/blob/client";
import { isSameOrigin } from "@/lib/admin-auth";
import type { S3CompatibleMediaSettings } from "@/lib/integration-settings";
import { isLocalMediaFilename } from "@/lib/media-storage-types";
import { getYouTubeVideoId, isYouTubeUrl } from "@/lib/youtube";

export type MediaKind = "image" | "audio";
export const MEDIA_SIZE_LIMITS = {
  image: 5 * 1024 * 1024,
  audio: 20 * 1024 * 1024,
} as const;
const imageContentTypes = ["image/jpeg", "image/png", "image/webp"] as const;
const audioContentTypes = [
  "audio/aac",
  "audio/mp4",
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
  "audio/webm",
  "audio/x-m4a",
  "audio/x-wav",
] as const;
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
const contentTypeByExtension: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".aac": "audio/aac",
  ".m4a": "audio/mp4",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".webm": "audio/webm",
};
const blobPathnamePattern = /^uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|aac|m4a|mp3|ogg|wav|webm)$/i;

export class MediaStorageError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "MediaStorageError";
  }
}

export function isLocalMediaPath(value: string, kind?: MediaKind) {
  if (!value.startsWith("/api/media/local/")) return false;
  const filename = value.slice("/api/media/local/".length);
  if (!isLocalMediaFilename(filename)) return false;
  if (!kind) return true;
  const extension = filename.slice(filename.lastIndexOf(".")).toLowerCase();
  return kind === "image"
    ? [".jpg", ".png", ".webp"].includes(extension)
    : ![".jpg", ".png", ".webp"].includes(extension);
}

export function isValidStoredImageUrl(value: string, s3PublicBaseUrl?: string) {
  if (isLocalMediaPath(value, "image")) return true;
  if (value.startsWith("/images/")) return !value.split("/").includes("..");

  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return false;
    if (
      url.hostname === "res.cloudinary.com" ||
      url.hostname.endsWith(".public.blob.vercel-storage.com")
    ) return true;
    if (!s3PublicBaseUrl) return false;

    const base = new URL(s3PublicBaseUrl);
    const basePath = base.pathname.replace(/\/+$/, "");
    return url.origin === base.origin &&
      url.pathname.startsWith(`${basePath}/`) &&
      !url.search &&
      !url.hash;
  } catch {
    return false;
  }
}

export function isValidThemeImageUrl(value: string) {
  if (isLocalMediaPath(value, "image")) return true;
  if (value.startsWith("/images/")) return !value.split("/").includes("..");

  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function isValidMusicUrl(value: string) {
  if (isYouTubeUrl(value)) return getYouTubeVideoId(value) !== null;
  if (isLocalMediaPath(value, "audio")) return true;

  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username &&
      !url.password;
  } catch {
    return false;
  }
}

function contentTypesFor(kind: MediaKind) {
  return kind === "image" ? imageContentTypes : audioContentTypes;
}

function maxSizeFor(kind: MediaKind) {
  return MEDIA_SIZE_LIMITS[kind];
}

function isSafeHttpsBaseUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash;
  } catch {
    return false;
  }
}

function isAllowedBlobPathname(pathname: string, kind: MediaKind) {
  if (!blobPathnamePattern.test(pathname)) return false;
  const extension = pathname.slice(pathname.lastIndexOf(".")).toLowerCase();
  return kind === "image"
    ? [".jpg", ".png", ".webp"].includes(extension)
    : ![".jpg", ".png", ".webp"].includes(extension);
}

function assertValidMediaFile(file: File, kind: MediaKind) {
  if (file.size === 0) throw new MediaStorageError("File kosong; pilih file yang valid.");
  if (file.size > maxSizeFor(kind)) {
    throw new MediaStorageError(
      kind === "image" ? "Ukuran gambar maksimal 5 MB." : "Ukuran musik maksimal 20 MB.",
      413,
    );
  }
  if (!(contentTypesFor(kind) as readonly string[]).includes(file.type)) {
    throw new MediaStorageError(
      kind === "image"
        ? "Gunakan gambar JPG, PNG, atau WebP."
        : "Gunakan file MP3, M4A, OGG, WAV, AAC, atau WebM.",
      415,
    );
  }
}

function localMediaDirectory() {
  return process.env.LOCAL_MEDIA_DIR?.trim()
    ? resolve(process.env.LOCAL_MEDIA_DIR.trim())
    : join(process.cwd(), ".local-media");
}

export async function saveLocalMedia(file: File, kind: MediaKind) {
  if (process.env.VERCEL === "1") {
    throw new MediaStorageError(
      "Penyimpanan Local tidak tersedia di Vercel. Pilih Vercel Blob di /admin/pengaturan.",
      503,
    );
  }
  assertValidMediaFile(file, kind);

  const extension = extensionByContentType[file.type];
  if (!extension) throw new MediaStorageError("Format media tidak didukung.", 415);

  const filename = `${randomUUID()}${extension}`;
  const directory = localMediaDirectory();
  await mkdir(directory, { recursive: true });
  await writeFile(
    join(/* turbopackIgnore: true */ directory, filename),
    Buffer.from(await file.arrayBuffer()),
    { flag: "wx" },
  );
  return `/api/media/local/${filename}`;
}

export function isValidLocalMediaFilename(filename: string) {
  return isLocalMediaFilename(filename);
}

export async function readLocalMedia(filename: string) {
  if (!isValidLocalMediaFilename(filename)) return null;
  const extension = filename.slice(filename.lastIndexOf(".")).toLowerCase();
  const contentType = contentTypeByExtension[extension];
  if (!contentType) return null;

  const data = await readFile(join(localMediaDirectory(), filename));
  return { data, contentType };
}

export async function handleVercelBlobClientUpload(
  request: Request,
  kind: MediaKind,
  authorize: () => Promise<void>,
  token: string | null,
  uploadMode: "client-token" | "presigned",
) {
  if (Number(request.headers.get("content-length") ?? 0) > 32 * 1024) {
    return Response.json({ error: "Permintaan upload tidak valid." }, { status: 413 });
  }

  if (uploadMode === "client-token") {
    if (!token) {
      return Response.json(
        { error: "Vercel Blob belum siap. Hubungkan Blob store ke project atau isi Read-Write Token." },
        { status: 503 },
      );
    }

    let body: HandleUploadBody;
    try {
      body = await request.json() as HandleUploadBody;
    } catch {
      return Response.json({ error: "Permintaan upload tidak valid." }, { status: 400 });
    }

    try {
      const result = await handleUpload({
        body,
        request,
        token,
        onBeforeGenerateToken: async (pathname) => {
          if (!isSameOrigin(request)) {
            throw new MediaStorageError("Permintaan tidak valid.", 403);
          }
          await authorize();
          if (!isAllowedBlobPathname(pathname, kind)) {
            throw new MediaStorageError("Nama file upload tidak valid.");
          }
          return {
            allowedContentTypes: [...contentTypesFor(kind)],
            maximumSizeInBytes: maxSizeFor(kind),
            addRandomSuffix: true,
          };
        },
      });
      return Response.json(result);
    } catch (error) {
      if (error instanceof MediaStorageError) {
        return Response.json({ error: error.message }, { status: error.status });
      }
      console.error("Could not create Vercel Blob upload token:", error);
      return Response.json({ error: "Vercel Blob gagal menyiapkan unggahan." }, { status: 502 });
    }
  }

  if (!process.env.BLOB_WEBHOOK_PUBLIC_KEY?.trim()) {
    return Response.json(
      { error: "Koneksi Blob belum menyediakan BLOB_WEBHOOK_PUBLIC_KEY. Perbarui koneksi store ke project." },
      { status: 503 },
    );
  }

  let body: HandleUploadPresignedBody;
  try {
    body = await request.json() as HandleUploadPresignedBody;
  } catch {
    return Response.json({ error: "Permintaan upload tidak valid." }, { status: 400 });
  }

  try {
    const result = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname) => {
        if (!isSameOrigin(request)) {
          throw new MediaStorageError("Permintaan tidak valid.", 403);
        }
        await authorize();
        if (!isAllowedBlobPathname(pathname, kind)) {
          throw new MediaStorageError("Nama file upload tidak valid.");
        }

        const allowedContentTypes = [...contentTypesFor(kind)];
        const maximumSizeInBytes = maxSizeFor(kind);
        const validUntil = Date.now() + 10 * 60 * 1000;
        const hasOidcCredentials = Boolean(
          process.env.BLOB_STORE_ID?.trim() && process.env.VERCEL_OIDC_TOKEN?.trim(),
        );
        const signedToken = await issueSignedToken({
          ...(hasOidcCredentials ? {} : { token: token ?? undefined }),
          pathname,
          operations: ["put"],
          allowedContentTypes,
          maximumSizeInBytes,
          validUntil,
        });

        return {
          token: signedToken,
          urlOptions: {
            allowedContentTypes,
            maximumSizeInBytes,
            validUntil,
            addRandomSuffix: true,
            allowOverwrite: false,
          },
        };
      },
    });
    return Response.json(result);
  } catch (error) {
    if (error instanceof MediaStorageError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error("Could not create Vercel Blob presigned upload:", error);
    return Response.json({ error: "Vercel Blob gagal menyiapkan unggahan." }, { status: 502 });
  }
}

export async function handleS3CompatibleClientUpload(
  request: Request,
  kind: MediaKind,
  authorize: () => Promise<void>,
  settings: S3CompatibleMediaSettings,
) {
  if (
    !isSafeHttpsBaseUrl(settings.endpoint) ||
    !settings.bucket ||
    !settings.region ||
    !isSafeHttpsBaseUrl(settings.publicBaseUrl) ||
    !settings.accessKeyId ||
    !settings.secretAccessKey
  ) {
    return Response.json(
      { error: "Lengkapi endpoint, bucket, region, URL publik, dan kredensial S3 di pengaturan media." },
      { status: 503 },
    );
  }
  if (Number(request.headers.get("content-length") ?? 0) > 32 * 1024) {
    return Response.json({ error: "Permintaan upload tidak valid." }, { status: 413 });
  }

  try {
    await authorize();
    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      throw new MediaStorageError("Data file upload tidak valid.");
    }
    if (
      typeof payload !== "object" ||
      payload === null ||
      !("contentType" in payload) ||
      !("size" in payload) ||
      typeof payload.contentType !== "string" ||
      typeof payload.size !== "number"
    ) {
      throw new MediaStorageError("Data file upload tidak valid.");
    }

    const { contentType, size } = payload;
    if (!(contentTypesFor(kind) as readonly string[]).includes(contentType)) {
      throw new MediaStorageError(
        kind === "image"
          ? "Gunakan gambar JPG, PNG, atau WebP."
          : "Gunakan file MP3, M4A, OGG, WAV, AAC, atau WebM.",
        415,
      );
    }
    if (!Number.isInteger(size) || size <= 0 || size > maxSizeFor(kind)) {
      throw new MediaStorageError(
        kind === "image" ? "Ukuran gambar maksimal 5 MB." : "Ukuran musik maksimal 20 MB.",
        size > maxSizeFor(kind) ? 413 : 400,
      );
    }

    const extension = extensionByContentType[contentType];
    if (!extension) throw new MediaStorageError("Format media tidak didukung.", 415);

    const pathname = `uploads/${randomUUID()}${extension}`;
    const client = new S3Client({
      endpoint: settings.endpoint,
      region: settings.region,
      forcePathStyle: settings.forcePathStyle,
      credentials: {
        accessKeyId: settings.accessKeyId,
        secretAccessKey: settings.secretAccessKey,
      },
    });
    let post: Awaited<ReturnType<typeof createPresignedPost>>;
    try {
      post = await createPresignedPost(client, {
        Bucket: settings.bucket,
        Key: pathname,
        Expires: 600,
        Fields: { "Content-Type": contentType },
        Conditions: [
          ["eq", "$Content-Type", contentType],
          ["content-length-range", 1, maxSizeFor(kind) + 32 * 1024],
        ],
      });
    } finally {
      client.destroy();
    }
    const publicBaseUrl = settings.publicBaseUrl.replace(/\/+$/, "");
    const encodedPath = pathname.split("/").map(encodeURIComponent).join("/");

    return Response.json({
      uploadUrl: post.url,
      fields: post.fields,
      mediaUrl: `${publicBaseUrl}/${encodedPath}`,
    });
  } catch (error) {
    if (error instanceof MediaStorageError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error("Could not create S3-compatible media upload:", error);
    return Response.json({ error: "Penyimpanan S3-compatible gagal menyiapkan unggahan." }, { status: 502 });
  }
}
