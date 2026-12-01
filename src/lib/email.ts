import "server-only";

import nodemailer from "nodemailer";
import { getEmailTransportConfig } from "@/lib/integration-settings";

type AuthEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export async function isSmtpConfigured() {
  const config = await getEmailTransportConfig();
  const hasUser = Boolean(config.user);
  const hasPassword = Boolean(config.password);
  return Boolean(config.host && config.from) && hasUser === hasPassword;
}

export function authEmailErrorMessage(error: unknown) {
  const details =
    typeof error === "object" && error !== null
      ? error as { code?: unknown; response?: unknown; responseCode?: unknown }
      : {};
  const code = typeof details.code === "string" ? details.code : "";
  const response = typeof details.response === "string" ? details.response : "";
  const responseCode = Number(details.responseCode);

  if (code === "EAUTH") {
    return "Server SMTP menolak autentikasi. Periksa SMTP_USER dan SMTP_PASSWORD.";
  }
  if (
    responseCode === 550 &&
    /domain.{0,40}not verified|verify.{0,40}domain/i.test(response)
  ) {
    return "Resend menolak email karena domain pengirim belum diverifikasi. Verifikasi domain di Resend dan gunakan alamat pengirim dari domain tersebut.";
  }
  if (responseCode === 550) {
    return "Server email menolak pesan. Periksa apakah alamat pengirim dan domainnya sudah diizinkan oleh penyedia email.";
  }
  if (["ECONNECTION", "ECONNREFUSED", "ETIMEDOUT", "ESOCKET"].includes(code)) {
    return "Server SMTP tidak dapat dihubungi. Periksa SMTP_HOST dan SMTP_PORT, lalu pastikan server email aktif.";
  }
  return "Email gagal dikirim. Periksa pengaturan SMTP dan alamat pengirim.";
}

export async function sendAuthEmail({ to, subject, text, html }: AuthEmail) {
  const config = await getEmailTransportConfig();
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
