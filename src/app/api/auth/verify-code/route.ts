import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { createAccountSession } from "@/lib/account-auth";
import { isSameOrigin, sessionSecret } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const verifySchema = z.object({
  email: z.string().trim().email().max(254),
  code: z.string().regex(/^\d{6}$/),
});

function hashCode(email: string, code: string) {
  return createHmac("sha256", sessionSecret()).update(`${email}:${code}`).digest();
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Email atau kode tidak valid." }, { status: 400 });
  }
  const parsed = verifySchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: "Masukkan email dan kode 6 digit yang valid." }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const codeHash = hashCode(email, parsed.data.code);
  const outcome = await prisma.$transaction(async (tx) => {
    const record = await tx.emailLoginCode.findUnique({ where: { email } });
    if (!record || record.expiresAt <= new Date() || record.attempts >= 5) {
      if (record && (record.expiresAt <= new Date() || record.attempts >= 5)) {
        await tx.emailLoginCode.delete({ where: { email } });
      }
      return { user: null, error: "Kode tidak valid atau sudah kedaluwarsa." };
    }

    const providedHash = Buffer.from(record.codeHash, "hex");
    const valid = providedHash.length === codeHash.length && timingSafeEqual(providedHash, codeHash);
    if (!valid) {
      await tx.emailLoginCode.update({
        where: { email },
        data: { attempts: { increment: 1 } },
      });
      return { user: null, error: "Kode tidak valid atau sudah kedaluwarsa." };
    }

    const consumed = await tx.emailLoginCode.deleteMany({
      where: { email, codeHash: record.codeHash, expiresAt: { gt: new Date() }, attempts: { lt: 5 } },
    });
    if (consumed.count !== 1) {
      return { user: null, error: "Kode sudah digunakan. Minta kode baru." };
    }

    const existingUser = await tx.user.findUnique({ where: { email } });
    if (existingUser?.role === "ADMIN" || existingUser?.deletedAt) {
      return { user: null, error: "Akun ini tidak dapat masuk melalui login pelanggan." };
    }

    const user = await tx.user.findUnique({
      where: { email },
      select: { id: true, role: true, deletedAt: true },
    });
    if (!user || user.role !== "CUSTOMER" || user.deletedAt) {
      return { user: null, error: "Akun belum terdaftar. Silakan buat akun terlebih dahulu." };
    }

    await tx.user.update({ where: { id: user.id }, data: { emailVerified: new Date() } });
    return { user, error: null };
  });

  if (!outcome.user) {
    return Response.json({ error: outcome.error }, { status: 401 });
  }

  await createAccountSession(outcome.user.id);
  return Response.json({ ok: true, redirectTo: "/akun" });
}
