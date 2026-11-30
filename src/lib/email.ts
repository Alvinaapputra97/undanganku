import "server-only";

import nodemailer from "nodemailer";

type AuthEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export function isSmtpConfigured() {
  const hasUser = Boolean(process.env.SMTP_USER?.trim());
  const hasPassword = Boolean(process.env.SMTP_PASSWORD);
  return Boolean(process.env.SMTP_HOST?.trim() && process.env.AUTH_EMAIL_FROM?.trim()) &&
    hasUser === hasPassword;
}

export function authEmailErrorMessage(error: unknown) {
  const code =
    typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
      ? error.code
      : "";

  if (code === "EAUTH") {
    return "Server SMTP menolak autentikasi. Periksa SMTP_USER dan SMTP_PASSWORD.";
  }
  if (["ECONNECTION", "ECONNREFUSED", "ETIMEDOUT", "ESOCKET"].includes(code)) {
    return "Server SMTP tidak dapat dihubungi. Periksa SMTP_HOST dan SMTP_PORT, lalu pastikan server email aktif.";
  }
  return "Email gagal dikirim. Periksa pengaturan SMTP dan alamat pengirim.";
}

export async function sendAuthEmail({ to, subject, text, html }: AuthEmail) {
  const host = process.env.SMTP_HOST?.trim();
  const from = process.env.AUTH_EMAIL_FROM?.trim();
  if (!host || !from) throw new Error("SMTP_HOST and AUTH_EMAIL_FROM are required.");

  const port = Number(process.env.SMTP_PORT ?? "1025");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_PORT must be a valid TCP port.");
  }

  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD;
  if (Boolean(user) !== Boolean(password)) {
    throw new Error("SMTP_USER and SMTP_PASSWORD must be configured together.");
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === "true",
    ...(user && password ? { auth: { user, pass: password } } : {}),
  });

  await transporter.sendMail({ from, to, subject, text, html });
}
