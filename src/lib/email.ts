import "server-only";

import nodemailer from "nodemailer";
import { getAuthEmailConfig } from "@/lib/integration-settings";

type AuthEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export async function isAuthEmailConfigured() {
  const config = await getAuthEmailConfig();
  if (config.provider === "brevo") {
    return Boolean(config.apiKey && config.senderEmail && config.senderName);
  }
  const hasUser = Boolean(config.user);
  const hasPassword = Boolean(config.password);
  return Boolean(config.host && config.from) && hasUser === hasPassword;
}

class EmailDeliveryError extends Error {
  constructor(
    readonly provider: "smtp" | "brevo",
    readonly status?: number,
    readonly reason?: "key_not_found" | "key_invalid" | "ip_restricted" | "account_restricted",
    readonly responseCode?: string,
  ) {
    super(`${provider} email delivery failed${status ? ` (HTTP ${status})` : ""}.`);
    this.name = "EmailDeliveryError";
  }
}

function getBrevoErrorDetails(body: unknown) {
  if (typeof body !== "object" || body === null) return {};

  const message = "message" in body && typeof body.message === "string"
    ? body.message.toLowerCase()
    : "";
  const responseCode = "code" in body &&
    typeof body.code === "string" &&
    /^[a-z][a-z0-9_-]{0,40}$/i.test(body.code)
    ? body.code
    : undefined;
  const details = `${responseCode ?? ""} ${message}`;
  let reason: EmailDeliveryError["reason"];

  if (/key not found|api key.{0,30}(invalid|not found)|invalid.{0,30}api key/i.test(details)) {
    reason = /key not found/i.test(details) ? "key_not_found" : "key_invalid";
  } else if (/\bip\b.{0,40}(not allowed|unauthorized|restricted)|(?:not allowed|unauthorized|restricted).{0,40}\bip\b/i.test(details)) {
    reason = "ip_restricted";
  } else if (/\b(account|organization)\b.{0,40}(inactive|disabled|blocked|not verified)/i.test(details)) {
    reason = "account_restricted";
  }

  return { reason, responseCode };
}

export function authEmailErrorMessage(error: unknown) {
  const details =
    typeof error === "object" && error !== null
      ? error as { code?: unknown; response?: unknown; responseCode?: unknown; provider?: unknown; reason?: unknown; status?: unknown }
      : {};
  const provider = details.provider === "brevo" ? "Brevo" : "SMTP";
  const status = Number(details.status);
  const code = typeof details.code === "string" ? details.code : "";
  const response = typeof details.response === "string" ? details.response : "";
  const responseCode = Number(details.responseCode);

  if (details.provider === "brevo") {
    if (status === 401 || status === 403) {
      if (details.reason === "key_not_found") {
        return "Brevo tidak mengenali API key yang dikirim. Pastikan key aktif dan berasal dari akun/workspace Brevo yang digunakan aplikasi.";
      }
      if (details.reason === "key_invalid") {
        return "Brevo menyatakan API key tidak valid. Buat API key v3 yang aktif di akun Brevo yang digunakan aplikasi, lalu simpan ulang.";
      }
      if (details.reason === "ip_restricted") {
        return "Brevo menolak akses dari alamat IP server. Periksa pembatasan IP pada pengaturan API key di Brevo.";
      }
      if (details.reason === "account_restricted") {
        return "Akun Brevo membatasi akses API. Periksa status dan verifikasi akun Brevo.";
      }
      if (typeof details.responseCode === "string") {
        return `Brevo menolak autentikasi (kode ${details.responseCode}). Periksa API key dan akses akun/workspace Brevo.`;
      }
      return "Brevo menolak autentikasi. Periksa API key di pengaturan email.";
    }
    if (status === 400) {
      return "Brevo menolak data email. Periksa alamat pengirim dan pastikan sender sudah diverifikasi.";
    }
    if (status === 429) {
      return "Batas pengiriman Brevo tercapai. Coba lagi beberapa saat.";
    }
    if (status >= 500) {
      return "Layanan Brevo sedang bermasalah. Coba lagi nanti.";
    }
    return "Email gagal dikirim melalui Brevo. Periksa API key dan pengaturan sender.";
  }

  if (code === "EAUTH" && /unauthorized ip address/i.test(response)) {
    return "Server SMTP menolak IP publik aplikasi (525 Unauthorized IP address). Izinkan IP keluar server aplikasi di pengaturan keamanan atau IP allowlist Brevo.";
  }
  if (code === "EAUTH") {
    return "Server SMTP menolak autentikasi. Periksa SMTP_USER dan SMTP_PASSWORD.";
  }
  if (
    responseCode === 550 &&
    /domain.{0,40}not verified|verify.{0,40}domain/i.test(response)
  ) {
    return `${provider} menolak email karena domain pengirim belum diverifikasi. Verifikasi domain dan gunakan alamat pengirim dari domain tersebut.`;
  }
  if (responseCode === 550) {
    return "Server email menolak pesan. Periksa apakah alamat pengirim dan domainnya sudah diizinkan oleh penyedia email.";
  }
  if (["ECONNECTION", "ECONNREFUSED", "ETIMEDOUT", "ESOCKET"].includes(code)) {
    return "Server SMTP tidak dapat dihubungi. Periksa SMTP_HOST dan SMTP_PORT, lalu pastikan server email aktif.";
  }
  return "Email gagal dikirim. Periksa pengaturan provider email dan alamat pengirim.";
}

export async function sendAuthEmail({ to, subject, text, html }: AuthEmail) {
  const config = await getAuthEmailConfig();
  if (config.provider === "brevo") {
    if (!config.apiKey || !config.senderEmail || !config.senderName) {
      throw new Error("Brevo API key, sender email, and sender name are required.");
    }
    let response: Response;
    try {
      response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          accept: "application/json",
          "api-key": config.apiKey,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          sender: { email: config.senderEmail, name: config.senderName },
          to: [{ email: to }],
          subject,
          textContent: text,
          htmlContent: html,
        }),
        cache: "no-store",
      });
    } catch {
      throw new EmailDeliveryError("brevo");
    }
    if (!response.ok) {
      let errorDetails: ReturnType<typeof getBrevoErrorDetails> = {};
      try {
        errorDetails = getBrevoErrorDetails(await response.json());
      } catch {
        // Fall back to the HTTP status when Brevo returns no JSON body.
      }
      throw new EmailDeliveryError("brevo", response.status, errorDetails.reason, errorDetails.responseCode);
    }
    return;
  }

  if (!config.host || !config.from) throw new Error("SMTP host and sender address are required.");
  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
    throw new Error("SMTP_PORT must be a valid TCP port.");
  }
  if (Boolean(config.user) !== Boolean(config.password)) {
    throw new Error("SMTP_USER and SMTP_PASSWORD must be configured together.");
  }

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    ...(config.user && config.password ? { auth: { user: config.user, pass: config.password } } : {}),
  });

  await transporter.sendMail({ from: config.from, to, subject, text, html });
}
