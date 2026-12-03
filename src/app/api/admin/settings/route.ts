import { z } from "zod";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import {
  getIntegrationSettingsSummary,
  saveIntegrationSettings,
} from "@/lib/integration-settings";
import { mediaStorageProviders } from "@/lib/media-storage-types";
import { db } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";

const senderSchema = z.string().trim().min(3).max(320).refine((value) => {
  const address = value.match(/<([^<>]+)>/)?.[1] ?? value;
  return z.email().safeParse(address.trim()).success;
}, "Alamat pengirim harus berupa email yang valid.");

const optionalHttpsUrlSchema = z.string().trim().max(512).refine((value) => {
  if (!value) return true;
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
}, "Endpoint dan URL publik S3 harus berupa URL HTTPS tanpa kredensial.");

const settingsSchema = z.union([
  z.object({
    service: z.literal("email"),
    provider: z.literal("smtp"),
    host: z.string().trim().min(1).max(255).regex(/^[A-Za-z0-9.-]+$/),
    port: z.number().int().min(1).max(65535),
    secure: z.boolean(),
    user: z.string().trim().max(254),
    password: z.string().max(1024).optional(),
    clearPassword: z.boolean().optional(),
    from: senderSchema,
  }).refine((value) => !value.clearPassword || !value.password, {
    message: "Pilih password baru atau hapus password tersimpan, bukan keduanya.",
  }),
  z.object({
    service: z.literal("email"),
    provider: z.literal("brevo"),
    apiKey: z.string().trim().max(4096).optional(),
    clearApiKey: z.boolean().optional(),
    senderEmail: z.email().max(254),
    senderName: z.string().trim().min(1).max(100),
  }).refine((value) => !value.clearApiKey || !value.apiKey, {
    message: "Masukkan API key baru atau hapus API key tersimpan, bukan keduanya.",
  }),
  z.object({
    service: z.literal("midtrans"),
    enabled: z.boolean(),
    serverKey: z.string().trim().max(512).optional(),
    clientKey: z.string().trim().max(512).optional(),
    isProduction: z.boolean(),
  }),
  z.object({
    service: z.literal("gemini"),
    apiKey: z.string().trim().max(4096).optional(),
    clearApiKey: z.boolean().optional(),
    model: z.string().trim().min(1).max(100).regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/),
  }).refine((value) => !value.clearApiKey || !value.apiKey?.trim(), {
    message: "Masukkan API key baru atau hapus API key tersimpan, bukan keduanya.",
  }),
  z.object({
    service: z.literal("mediaStorage"),
    provider: z.enum(mediaStorageProviders),
    vercelBlobToken: z.string().max(4096).optional(),
    clearVercelBlobToken: z.boolean().optional(),
    s3Endpoint: optionalHttpsUrlSchema,
    s3Bucket: z.string().trim().max(63),
    s3Region: z.string().trim().max(64),
    s3PublicBaseUrl: optionalHttpsUrlSchema,
    s3AccessKeyId: z.string().max(512).optional(),
    s3SecretAccessKey: z.string().max(1024).optional(),
    s3ForcePathStyle: z.boolean(),
    clearS3Credentials: z.boolean().optional(),
  }).refine((value) => !value.clearVercelBlobToken || !value.vercelBlobToken?.trim(), {
    message: "Masukkan token baru atau hapus token tersimpan, bukan keduanya.",
  }).refine((value) =>
    !value.clearS3Credentials ||
    (!value.s3AccessKeyId?.trim() && !value.s3SecretAccessKey?.trim()), {
    message: "Masukkan kredensial S3 baru atau hapus kredensial tersimpan, bukan keduanya.",
  }),
]);

export async function GET() {
  const admin = await getAdminSession();
  if (!admin) {
    return Response.json({ error: "Silakan login sebagai admin." }, { status: 401 });
  }
  return Response.json({ settings: await getIntegrationSettingsSummary() });
}

export async function PATCH(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  const admin = await getAdminSession();
  if (!admin) {
    return Response.json({ error: "Silakan login sebagai admin." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Data pengaturan tidak valid." }, { status: 400 });
  }

  const parsed = settingsSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({
      error: parsed.error.issues[0]?.message ?? "Data pengaturan tidak valid.",
    }, { status: 400 });
  }
  if (
    parsed.data.service === "mediaStorage" &&
    parsed.data.provider === "local" &&
    process.env.VERCEL === "1"
  ) {
    return Response.json({
      error: "Penyimpanan lokal tidak tersedia di Vercel. Pilih Vercel Blob.",
    }, { status: 400 });
  }

  try {
    await saveIntegrationSettings(parsed.data);
    await db.insert(auditLogs).values({
      actorId: admin.id,
      action: "UPDATE",
      entity: "SETTINGS",
      entityId: parsed.data.service,
      metadata: {
        service: parsed.data.service,
        ...(parsed.data.service === "email" ? { provider: parsed.data.provider } : {}),
        ...(parsed.data.service === "mediaStorage" ? { provider: parsed.data.provider } : {}),
        ...(parsed.data.service === "gemini" ? { model: parsed.data.model } : {}),
      },
    });
    return Response.json({ settings: await getIntegrationSettingsSummary() });
  } catch (error) {
    console.error("Could not save integration settings:", error);
    return Response.json({ error: "Pengaturan integrasi gagal disimpan." }, { status: 500 });
  }
}
