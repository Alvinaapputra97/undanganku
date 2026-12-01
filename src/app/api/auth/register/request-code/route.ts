import { createHmac, randomInt } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { hashPassword, isSameOrigin, sessionSecret } from "@/lib/admin-auth";
import { authEmailErrorMessage, isAuthEmailConfigured, sendAuthEmail } from "@/lib/email";
import { db } from "@/lib/db";
import { emailRegistrationCodes, users } from "@/lib/db/schema";
import { isPasswordStrong, PASSWORD_REQUIREMENTS_MESSAGE } from "@/lib/password-policy";
import { normalizeIndonesianPhone } from "@/lib/indonesian-phone";

const requestSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(1).max(30),
  password: z.string().min(8, { error: "Password minimal 8 karakter." }).max(256)
    .refine(isPasswordStrong, { message: PASSWORD_REQUIREMENTS_MESSAGE }),
});

function hashCode(email: string, code: string) {
  return createHmac("sha256", sessionSecret()).update(`${email}:${code}`).digest("hex");
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Data pendaftaran tidak valid." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data pendaftaran tidak valid." }, { status: 400 });
  }
  const phone = normalizeIndonesianPhone(parsed.data.phone);
  if (!phone) {
    return Response.json({ error: "Masukkan nomor telepon Indonesia yang valid, misalnya 08xxxxxxxxxx atau +628xxxxxxxxxx." }, { status: 400 });
  }
  const email = parsed.data.email.toLowerCase();
  const [existingUser] = await db.select({ id: users.id }).from(users)
    .where(and(eq(users.email, email), isNull(users.deletedAt))).limit(1);
  if (existingUser) {
    return Response.json({ error: "Email sudah terdaftar. Silakan masuk." }, { status: 409 });
  }
  if (!(await isAuthEmailConfigured())) {
    return Response.json({ error: "Pendaftaran OTP belum aktif. Administrator perlu mengatur provider email." }, { status: 503 });
  }

  const now = new Date();
  const [previous] = await db.select().from(emailRegistrationCodes).where(eq(emailRegistrationCodes.email, email)).limit(1);
  if (previous && previous.resendAfter > now) {
    return Response.json(
      { error: "Tunggu sebentar sebelum meminta kode baru." },
      { status: 429, headers: { "Retry-After": String(Math.ceil((previous.resendAfter.getTime() - now.getTime()) / 1000)) } },
    );
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const codeHash = hashCode(email, code);
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);
  const resendAfter = new Date(now.getTime() + 60 * 1000);
  const name = parsed.data.name;
  const passwordHash = hashPassword(parsed.data.password);
  await db.insert(emailRegistrationCodes).values({
    email,
    name,
    whatsapp: phone,
    passwordHash,
    codeHash,
    expiresAt,
    resendAfter,
  }).onConflictDoUpdate({
    target: emailRegistrationCodes.email,
    set: {
      name: parsed.data.name,
      whatsapp: phone,
      passwordHash,
      codeHash,
      expiresAt,
      resendAfter,
      attempts: 0,
    },
  });

  try {
    await sendAuthEmail({
      to: email,
      subject: "Verifikasi pendaftaran Nusantara Wedding",
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#2d261f"><p>Gunakan kode berikut untuk menyelesaikan pendaftaran:</p><p style="font-size:32px;letter-spacing:8px;font-weight:bold">${code}</p><p>Kode berlaku selama 10 menit. Jangan bagikan kode ini kepada siapa pun.</p></div>`,
      text: `Kode verifikasi pendaftaran Nusantara Wedding: ${code}. Kode berlaku 10 menit. Jangan bagikan kode ini kepada siapa pun.`,
    });
  } catch (error) {
    await db.delete(emailRegistrationCodes)
      .where(and(eq(emailRegistrationCodes.email, email), eq(emailRegistrationCodes.codeHash, codeHash)));
    console.error("Could not send registration verification email:", error);
    return Response.json({ error: authEmailErrorMessage(error) }, { status: 502 });
  }

  return Response.json({ ok: true, message: "Kode verifikasi telah dikirim ke email." });
}
