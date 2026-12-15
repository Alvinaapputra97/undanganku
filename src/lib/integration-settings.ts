import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { sessionSecret } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { integrationSettings } from "@/lib/db/schema";
import type { MediaStorageProvider } from "@/lib/media-storage-types";

const SETTINGS_ID = "global";

function encryptionKey() {
  return createHash("sha256")
    .update("nusantara-wedding:integration-settings:v1\0")
    .update(sessionSecret())
    .digest();
}

function encryptSecret(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64url")}:${cipher.getAuthTag().toString("base64url")}:${encrypted.toString("base64url")}`;
}

function decryptSecret(value: string | null) {
  if (!value) return null;
  const [version, ivText, tagText, encryptedText] = value.split(":");
  if (version !== "v1" || !ivText || !tagText || !encryptedText) {
    throw new Error("Stored integration credential has an unsupported format.");
  }

  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivText, "base64url"));
  decipher.setAuthTag(Buffer.from(tagText, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedText, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

async function loadStoredSettings() {
  return db.query.integrationSettings.findFirst({
    where: eq(integrationSettings.id, SETTINGS_ID),
  });
}

type StoredSettings = Awaited<ReturnType<typeof loadStoredSettings>>;

function smtpPortFromEnv() {
  return Number(process.env.SMTP_PORT ?? "1025");
}

export type AuthEmailProvider = "smtp" | "brevo";

function parseSender(configured: string) {
  const match = configured.match(/^\s*(.*?)\s*<([^<>]+)>\s*$/);
  return {
    email: match?.[2]?.trim() ?? configured.trim(),
    name: match?.[1]?.trim() || "Satu Moment",
  };
}

function resolveEmailTransportConfig(stored: StoredSettings) {
  const useDatabase = stored?.smtpManaged ?? false;
  const envSender = parseSender(process.env.BREVO_SENDER_EMAIL?.trim() ?? "");
  const storedLegacySender = parseSender(stored?.authEmailFrom ?? "");
  const storedProvider = stored?.authEmailProvider;
  const provider: AuthEmailProvider = useDatabase
    ? storedProvider === "brevo" ? "brevo" : "smtp"
    : process.env.AUTH_EMAIL_PROVIDER?.trim().toLowerCase() === "brevo" ? "brevo" : "smtp";
  return {
    provider,
    host: useDatabase ? stored?.smtpHost ?? "" : process.env.SMTP_HOST?.trim() ?? "",
    port: useDatabase ? stored?.smtpPort ?? 1025 : smtpPortFromEnv(),
    secure: useDatabase ? stored?.smtpSecure ?? false : process.env.SMTP_SECURE === "true",
    user: useDatabase ? stored?.smtpUser ?? "" : process.env.SMTP_USER?.trim() ?? "",
    password: useDatabase
      ? decryptSecret(stored?.smtpPasswordEncrypted ?? null)
      : process.env.SMTP_PASSWORD ?? "",
    from: useDatabase ? stored?.authEmailFrom ?? "" : process.env.AUTH_EMAIL_FROM?.trim() ?? "",
    apiKey: useDatabase
      ? decryptSecret(stored?.brevoApiKeyEncrypted ?? null) ?? ""
      : process.env.BREVO_API_KEY?.trim() ?? "",
    senderEmail: useDatabase
      ? stored?.brevoSenderEmail ?? storedLegacySender.email
      : envSender.email,
    senderName: useDatabase
      ? stored?.brevoSenderName ?? storedLegacySender.name
      : process.env.BREVO_SENDER_NAME?.trim() || envSender.name,
    managed: useDatabase,
  };
}

function resolveMidtransConfig(stored: StoredSettings) {
  const useDatabase = stored?.midtransManaged ?? false;
  return {
    serverKey: useDatabase
      ? decryptSecret(stored?.midtransServerKeyEncrypted ?? null) ?? ""
      : process.env.MIDTRANS_SERVER_KEY?.trim() ?? "",
    isProduction: useDatabase
      ? stored?.midtransIsProduction ?? false
      : process.env.MIDTRANS_IS_PRODUCTION === "true",
    managed: useDatabase,
  };
}

function resolveDokuConfig(stored: StoredSettings) {
  const useDatabase = stored?.dokuManaged ?? false;
  return {
    clientId: useDatabase
      ? decryptSecret(stored?.dokuClientIdEncrypted ?? null) ?? ""
      : process.env.DOKU_CLIENT_ID?.trim() ?? "",
    secretKey: useDatabase
      ? decryptSecret(stored?.dokuSecretKeyEncrypted ?? null) ?? ""
      : process.env.DOKU_SECRET_KEY?.trim() ?? "",
    isProduction: useDatabase
      ? stored?.dokuIsProduction ?? false
      : process.env.DOKU_IS_PRODUCTION === "true",
    managed: useDatabase,
  };
}

function resolveGeminiConfig(stored: StoredSettings) {
  const useDatabase = stored?.geminiManaged ?? false;
  return {
    apiKey: useDatabase
      ? decryptSecret(stored?.geminiApiKeyEncrypted ?? null) ?? ""
      : process.env.GEMINI_API_KEY?.trim() ?? "",
    model: useDatabase
      ? stored?.geminiModel?.trim() || "gemini-3.1-flash-lite"
      : process.env.GEMINI_MODEL?.trim() || "gemini-3.1-flash-lite",
    managed: useDatabase,
  };
}

function resolveMediaStorageProvider(stored: StoredSettings): MediaStorageProvider {
  if (stored?.mediaStorageProvider === "vercel_blob") return "vercel_blob";
  if (stored?.mediaStorageProvider === "s3_compatible") return "s3_compatible";
  return "local";
}

function resolveVercelBlobToken(stored: StoredSettings) {
  return decryptSecret(stored?.vercelBlobTokenEncrypted ?? null)?.trim()
    || process.env.BLOB_READ_WRITE_TOKEN?.trim()
    || null;
}

function hasVercelBlobOidcCredentials() {
  return Boolean(process.env.BLOB_STORE_ID?.trim() && process.env.VERCEL_OIDC_TOKEN?.trim());
}

function hasVercelBlobWebhookPublicKey() {
  return Boolean(process.env.BLOB_WEBHOOK_PUBLIC_KEY?.trim());
}

function resolveVercelBlobUploadMode(token: string | null) {
  const hasOidcCredentials = hasVercelBlobOidcCredentials();
  const hasWebhookPublicKey = hasVercelBlobWebhookPublicKey();
  const hasStaticToken = Boolean(token);
  if (
    (hasWebhookPublicKey && (hasOidcCredentials || hasStaticToken)) ||
    (hasOidcCredentials && !hasStaticToken)
  ) {
    return "presigned" as const;
  }
  return "client-token" as const;
}

function resolveS3Settings(stored: StoredSettings) {
  return {
    endpoint: stored?.s3Endpoint ?? "",
    bucket: stored?.s3Bucket ?? "",
    region: stored?.s3Region ?? "",
    publicBaseUrl: stored?.s3PublicBaseUrl ?? "",
    accessKeyId: decryptSecret(stored?.s3AccessKeyIdEncrypted ?? null) ?? "",
    secretAccessKey: decryptSecret(stored?.s3SecretAccessKeyEncrypted ?? null) ?? "",
    forcePathStyle: stored?.s3ForcePathStyle ?? true,
  };
}

function isHttpsUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

export async function getAuthEmailConfig() {
  return resolveEmailTransportConfig(await loadStoredSettings());
}

export async function getMidtransConfig() {
  return resolveMidtransConfig(await loadStoredSettings());
}

export async function getDokuConfig() {
  return resolveDokuConfig(await loadStoredSettings());
}

export async function getGeminiConfig() {
  return resolveGeminiConfig(await loadStoredSettings());
}

export async function isDokuEnabled() {
  const stored = await loadStoredSettings();
  return stored?.dokuEnabled ?? true;
}

export async function getMediaStorageUploadOptions() {
  const stored = await loadStoredSettings();
  const provider = resolveMediaStorageProvider(stored);
  return {
    provider,
    vercelBlobUploadMode: provider === "vercel_blob"
      ? resolveVercelBlobUploadMode(resolveVercelBlobToken(stored))
      : "client-token" as const,
  };
}

export type S3CompatibleMediaSettings = ReturnType<typeof resolveS3Settings>;

export async function getMediaStorageConfig() {
  const stored = await loadStoredSettings();
  const vercelBlobToken = resolveVercelBlobToken(stored);
  return {
    provider: resolveMediaStorageProvider(stored),
    vercelBlobToken,
    vercelBlobUploadMode: resolveVercelBlobUploadMode(vercelBlobToken),
    s3: resolveS3Settings(stored),
  };
}

export async function getIntegrationSettingsSummary() {
  const stored = await loadStoredSettings();
  const email = resolveEmailTransportConfig(stored);
  const doku = resolveDokuConfig(stored);
  const gemini = resolveGeminiConfig(stored);
  const mediaStorageProvider = resolveMediaStorageProvider(stored);
  const vercelBlobToken = resolveVercelBlobToken(stored);
  const vercelBlobOidcConfigured = hasVercelBlobOidcCredentials();
  const vercelBlobWebhookPublicKeyAvailable = hasVercelBlobWebhookPublicKey();
  const s3 = resolveS3Settings(stored);
  const emailHasAuth = Boolean(email.user) === Boolean(email.password);
  const emailConfigured = email.provider === "brevo"
    ? Boolean(email.apiKey && email.senderEmail && email.senderName)
    : Boolean(email.host && email.from && emailHasAuth) &&
      Number.isInteger(email.port) &&
      email.port > 0 &&
      email.port <= 65535;
  const s3Configured = Boolean(
    isHttpsUrl(s3.endpoint) &&
    s3.bucket &&
    s3.region &&
    isHttpsUrl(s3.publicBaseUrl) &&
    s3.accessKeyId &&
    s3.secretAccessKey,
  );

  return {
    email: {
      provider: email.provider,
      host: email.host,
      port: email.port,
      secure: email.secure,
      user: email.user,
      from: email.from,
      hasPassword: Boolean(email.password),
      senderEmail: email.senderEmail,
      senderName: email.senderName,
      hasApiKey: Boolean(email.apiKey),
      configured: emailConfigured,
      managed: email.managed,
    },
    doku: {
      enabled: stored?.dokuEnabled ?? true,
      isProduction: doku.isProduction,
      hasClientId: Boolean(doku.clientId),
      hasSecretKey: Boolean(doku.secretKey),
      configured: Boolean(doku.clientId && doku.secretKey),
      managed: doku.managed,
    },
    gemini: {
      model: gemini.model,
      hasApiKey: Boolean(gemini.apiKey),
      configured: Boolean(gemini.apiKey && gemini.model),
      managed: gemini.managed,
    },
    mediaStorage: {
      provider: mediaStorageProvider,
      localAvailable: process.env.VERCEL !== "1",
      hasVercelBlobToken: Boolean(vercelBlobToken),
      vercelBlobOidcConfigured,
      vercelBlobWebhookPublicKeyAvailable,
      s3Endpoint: s3.endpoint,
      s3Bucket: s3.bucket,
      s3Region: s3.region,
      s3PublicBaseUrl: s3.publicBaseUrl,
      s3ForcePathStyle: s3.forcePathStyle,
      hasS3Credentials: Boolean(s3.accessKeyId && s3.secretAccessKey),
      configured: mediaStorageProvider === "local"
        ? process.env.VERCEL !== "1"
        : mediaStorageProvider === "vercel_blob"
          ? Boolean(
              vercelBlobToken ||
              (vercelBlobOidcConfigured && vercelBlobWebhookPublicKeyAvailable),
            )
          : s3Configured,
      managed: Boolean(stored?.mediaStorageProvider),
    },
  };
}

export type IntegrationSettingsUpdate =
  | {
      service: "email";
      provider: "smtp";
      host: string;
      port: number;
      secure: boolean;
      user: string;
      password?: string;
      clearPassword?: boolean;
      from: string;
    }
  | {
      service: "email";
      provider: "brevo";
      apiKey?: string;
      clearApiKey?: boolean;
      senderEmail: string;
      senderName: string;
    }
  | {
      service: "doku";
      enabled: boolean;
      clientId?: string;
      secretKey?: string;
      isProduction: boolean;
    }
  | {
      service: "gemini";
      apiKey?: string;
      clearApiKey?: boolean;
      model: string;
    }
  | {
      service: "mediaStorage";
      provider: MediaStorageProvider;
      vercelBlobToken?: string;
      clearVercelBlobToken?: boolean;
      s3Endpoint: string;
      s3Bucket: string;
      s3Region: string;
      s3PublicBaseUrl: string;
      s3AccessKeyId?: string;
      s3SecretAccessKey?: string;
      s3ForcePathStyle: boolean;
      clearS3Credentials?: boolean;
    };

export async function saveIntegrationSettings(input: IntegrationSettingsUpdate) {
  if (input.service === "email") {
    const stored = await loadStoredSettings();
    if (input.provider === "brevo") {
      const apiKey = input.clearApiKey
        ? null
        : input.apiKey?.trim()
          ? encryptSecret(input.apiKey.trim())
          : stored?.smtpManaged
            ? undefined
            : process.env.BREVO_API_KEY?.trim()
              ? encryptSecret(process.env.BREVO_API_KEY.trim())
              : undefined;
      await db.insert(integrationSettings).values({
        id: SETTINGS_ID,
        smtpManaged: true,
        authEmailProvider: "brevo",
        brevoApiKeyEncrypted: apiKey ?? null,
        brevoSenderEmail: input.senderEmail.trim(),
        brevoSenderName: input.senderName.trim(),
      }).onConflictDoUpdate({
        target: integrationSettings.id,
        set: {
          smtpManaged: true,
          authEmailProvider: "brevo",
          ...(input.clearApiKey
            ? { brevoApiKeyEncrypted: null }
            : apiKey
              ? { brevoApiKeyEncrypted: apiKey }
              : {}),
          brevoSenderEmail: input.senderEmail.trim(),
          brevoSenderName: input.senderName.trim(),
        },
      });
    } else {
      const password = input.clearPassword
        ? null
        : input.password
          ? encryptSecret(input.password)
          : stored?.smtpManaged
            ? undefined
            : process.env.SMTP_PASSWORD
              ? encryptSecret(process.env.SMTP_PASSWORD)
              : undefined;
      await db.insert(integrationSettings).values({
        id: SETTINGS_ID,
        smtpManaged: true,
        authEmailProvider: "smtp",
        smtpHost: input.host,
        smtpPort: input.port,
        smtpSecure: input.secure,
        smtpUser: input.user || null,
        smtpPasswordEncrypted: password ?? null,
        authEmailFrom: input.from,
      }).onConflictDoUpdate({
        target: integrationSettings.id,
        set: {
          smtpManaged: true,
          authEmailProvider: "smtp",
          smtpHost: input.host,
          smtpPort: input.port,
          smtpSecure: input.secure,
          smtpUser: input.user || null,
          ...(input.clearPassword
            ? { smtpPasswordEncrypted: null }
            : password
              ? { smtpPasswordEncrypted: password }
              : {}),
          authEmailFrom: input.from,
        },
      });
    }
    return;
  }

  if (input.service === "doku") {
    const stored = await loadStoredSettings();
    const clientId = input.clientId?.trim()
      ? encryptSecret(input.clientId.trim())
      : stored?.dokuManaged
        ? undefined
        : process.env.DOKU_CLIENT_ID?.trim()
          ? encryptSecret(process.env.DOKU_CLIENT_ID.trim())
          : undefined;
    const secretKey = input.secretKey?.trim()
      ? encryptSecret(input.secretKey.trim())
      : stored?.dokuManaged
        ? undefined
        : process.env.DOKU_SECRET_KEY?.trim()
          ? encryptSecret(process.env.DOKU_SECRET_KEY.trim())
          : undefined;
    await db.insert(integrationSettings).values({
      id: SETTINGS_ID,
      dokuEnabled: input.enabled,
      dokuManaged: true,
      dokuClientIdEncrypted: clientId ?? null,
      dokuSecretKeyEncrypted: secretKey ?? null,
      dokuIsProduction: input.isProduction,
    }).onConflictDoUpdate({
      target: integrationSettings.id,
      set: {
        dokuEnabled: input.enabled,
        dokuManaged: true,
        ...(clientId ? { dokuClientIdEncrypted: clientId } : {}),
        ...(secretKey ? { dokuSecretKeyEncrypted: secretKey } : {}),
        dokuIsProduction: input.isProduction,
      },
    });
    return;
  }

  if (input.service === "gemini") {
    const stored = await loadStoredSettings();
    const apiKey = input.clearApiKey
      ? null
      : input.apiKey?.trim()
        ? encryptSecret(input.apiKey.trim())
        : stored?.geminiManaged
          ? undefined
          : process.env.GEMINI_API_KEY?.trim()
            ? encryptSecret(process.env.GEMINI_API_KEY.trim())
            : undefined;
    await db.insert(integrationSettings).values({
      id: SETTINGS_ID,
      geminiManaged: true,
      geminiApiKeyEncrypted: apiKey ?? null,
      geminiModel: input.model.trim(),
    }).onConflictDoUpdate({
      target: integrationSettings.id,
      set: {
        geminiManaged: true,
        geminiModel: input.model.trim(),
        ...(input.clearApiKey
          ? { geminiApiKeyEncrypted: null }
          : apiKey
            ? { geminiApiKeyEncrypted: apiKey }
            : {}),
      },
    });
    return;
  }

  const vercelBlobToken = input.clearVercelBlobToken
    ? null
    : input.vercelBlobToken?.trim()
      ? encryptSecret(input.vercelBlobToken.trim())
      : undefined;
  const s3AccessKeyId = input.clearS3Credentials
    ? null
    : input.s3AccessKeyId?.trim()
      ? encryptSecret(input.s3AccessKeyId.trim())
      : undefined;
  const s3SecretAccessKey = input.clearS3Credentials
    ? null
    : input.s3SecretAccessKey?.trim()
      ? encryptSecret(input.s3SecretAccessKey.trim())
      : undefined;
  const s3Settings = {
    s3Endpoint: input.s3Endpoint.trim() || null,
    s3Bucket: input.s3Bucket.trim() || null,
    s3Region: input.s3Region.trim() || null,
    s3PublicBaseUrl: input.s3PublicBaseUrl.trim() || null,
    s3ForcePathStyle: input.s3ForcePathStyle,
  };

  await db.insert(integrationSettings).values({
    id: SETTINGS_ID,
    mediaStorageProvider: input.provider,
    vercelBlobTokenEncrypted: vercelBlobToken ?? null,
    s3AccessKeyIdEncrypted: s3AccessKeyId ?? null,
    s3SecretAccessKeyEncrypted: s3SecretAccessKey ?? null,
    ...s3Settings,
  }).onConflictDoUpdate({
    target: integrationSettings.id,
    set: {
      mediaStorageProvider: input.provider,
      ...s3Settings,
      ...(input.clearVercelBlobToken
        ? { vercelBlobTokenEncrypted: null }
        : vercelBlobToken
          ? { vercelBlobTokenEncrypted: vercelBlobToken }
          : {}),
      ...(input.clearS3Credentials
        ? {
            s3AccessKeyIdEncrypted: null,
            s3SecretAccessKeyEncrypted: null,
          }
        : {
            ...(s3AccessKeyId ? { s3AccessKeyIdEncrypted: s3AccessKeyId } : {}),
            ...(s3SecretAccessKey ? { s3SecretAccessKeyEncrypted: s3SecretAccessKey } : {}),
          }),
    },
  });
}
