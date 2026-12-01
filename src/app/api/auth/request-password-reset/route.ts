import { createHash, randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { isSameOrigin } from "@/lib/admin-auth";
import { authEmailErrorMessage, isSmtpConfigured, sendAuthEmail } from "@/lib/email";
import { db } from "@/lib/db";
import { passwordResetTokens, users } from "@/lib/db/schema";

const requestSchema = z.object({
  email: z.string().trim().email().max(254),
});

const genericMessage = "Jika akun pelanggan dengan email tersebut tersedia, tautan reset akan dikirim.";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Alamat email tidak valid." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: "Masukkan alamat email yang valid." }, { status: 400 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!(await isSmtpConfigured()) || !appUrl) {
    return Response.json({ error: "Reset password lewat email belum dikonfigurasi. Hubungi administrator." }, { status: 503 });
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(appUrl);
    if (process.env.NODE_ENV === "production" && baseUrl.protocol !== "https:") {
      throw new Error("Production app URL must use HTTPS.");
    }
  } catch {
    return Response.json({ error: "NEXT_PUBLIC_APP_URL tidak valid untuk reset password." }, { status: 503 });
  }

  const email = parsed.data.email.toLowerCase();
  const [user] = await db.select({
    role: users.role,
    deletedAt: users.deletedAt,
    passwordHash: users.passwordHash,
  }).from(users).where(eq(users.email, email)).limit(1);
  if (!user || user.role !== "CUSTOMER" || user.deletedAt || !user.passwordHash) {
    return Response.json({ ok: true, message: genericMessage });
  }

  const now = new Date();
  const [previous] = await db.select({ resendAfter: passwordResetTokens.resendAfter })
    .from(passwordResetTokens).where(eq(passwordResetTokens.email, email)).limit(1);
  if (previous && previous.resendAfter > now) {
    return Response.json({ ok: true, message: genericMessage });
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);
  const resendAfter = new Date(now.getTime() + 60 * 1000);
  await db.insert(passwordResetTokens).values({ email, tokenHash, expiresAt, resendAfter })
    .onConflictDoUpdate({
      target: passwordResetTokens.email,
      set: { tokenHash, expiresAt, resendAfter, attempts: 0 },
    });

  const resetUrl = new URL("/reset-password", baseUrl);
  resetUrl.searchParams.set("email", email);
  resetUrl.searchParams.set("token", token);
  try {
    await sendAuthEmail({
      to: email,
      subject: "Reset password Nusantara Wedding",
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#2d261f"><p>Gunakan tautan berikut untuk membuat kata sandi baru:</p><p><a href="${resetUrl.toString()}">Reset password</a></p><p>Tautan berlaku 30 menit. Jika Anda tidak meminta reset, abaikan email ini.</p></div>`,
      text: `Reset password Nusantara Wedding: ${resetUrl.toString()}. Tautan berlaku 30 menit.`,
    });
  } catch (error) {
    await db.delete(passwordResetTokens)
      .where(and(eq(passwordResetTokens.email, email), eq(passwordResetTokens.tokenHash, tokenHash)));
    console.error("Could not send password reset email:", error);
    return Response.json({ error: authEmailErrorMessage(error) }, { status: 502 });
  }

  return Response.json({ ok: true, message: genericMessage });
}
