import { createHmac, randomInt } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { isSameOrigin, sessionSecret } from "@/lib/admin-auth";
import { authEmailErrorMessage, isAuthEmailConfigured, sendAuthEmail } from "@/lib/email";
import { db } from "@/lib/db";
import { emailLoginCodes } from "@/lib/db/schema";

const requestSchema = z.object({
  email: z.string().trim().email().max(254),
});

function hashCode(email: string, code: string) {
  return createHmac("sha256", sessionSecret())
    .update(`${email}:${code}`)
    .digest("hex");
}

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

  if (!(await isAuthEmailConfigured())) {
    return Response.json({ error: "Layanan email belum dikonfigurasi. Hubungi administrator." }, { status: 503 });
  }

  const email = parsed.data.email.toLowerCase();
  const now = new Date();
  const [existing] = await db.select().from(emailLoginCodes).where(eq(emailLoginCodes.email, email)).limit(1);
  if (existing && existing.resendAfter > now) {
    return Response.json(
      { error: "Tunggu sebentar sebelum meminta kode baru." },
      { status: 429, headers: { "Retry-After": String(Math.ceil((existing.resendAfter.getTime() - now.getTime()) / 1000)) } },
    );
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const codeHash = hashCode(email, code);
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);
  const resendAfter = new Date(now.getTime() + 60 * 1000);

  await db.insert(emailLoginCodes).values({ email, codeHash, expiresAt, resendAfter })
    .onConflictDoUpdate({
      target: emailLoginCodes.email,
      set: { codeHash, expiresAt, resendAfter, attempts: 0 },
    });

  try {
    await sendAuthEmail({
      to: email,
      subject: "Kode masuk Nusantara Wedding",
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#2d261f"><p>Gunakan kode berikut untuk masuk ke Nusantara Wedding:</p><p style="font-size:32px;letter-spacing:8px;font-weight:bold">${code}</p><p>Kode berlaku selama 10 menit. Jangan bagikan kode ini kepada siapa pun.</p></div>`,
      text: `Kode masuk Nusantara Wedding: ${code}. Kode berlaku selama 10 menit. Jangan bagikan kode ini kepada siapa pun.`,
    });
  } catch (error) {
    await db.delete(emailLoginCodes)
      .where(and(eq(emailLoginCodes.email, email), eq(emailLoginCodes.codeHash, codeHash)));
    console.error("Could not send login verification email:", error);
    return Response.json({ error: authEmailErrorMessage(error) }, { status: 502 });
  }

  return Response.json({ ok: true, message: "Kode login telah dikirim ke email." });
}
