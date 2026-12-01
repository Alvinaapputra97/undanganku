import { createHmac, timingSafeEqual } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { createAccountSession } from "@/lib/account-auth";
import { isSameOrigin, sessionSecret } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { emailLoginCodes, users } from "@/lib/db/schema";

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
  const outcome = await db.transaction(async (tx) => {
    const [record] = await tx.select().from(emailLoginCodes).where(eq(emailLoginCodes.email, email)).limit(1);
    if (!record || record.expiresAt <= new Date() || record.attempts >= 5) {
      if (record && (record.expiresAt <= new Date() || record.attempts >= 5)) {
        await tx.delete(emailLoginCodes).where(eq(emailLoginCodes.email, email));
      }
      return { user: null, error: "Kode tidak valid atau sudah kedaluwarsa." };
    }

    const providedHash = Buffer.from(record.codeHash, "hex");
    const valid = providedHash.length === codeHash.length && timingSafeEqual(providedHash, codeHash);
    if (!valid) {
      await tx.update(emailLoginCodes)
        .set({ attempts: sql`${emailLoginCodes.attempts} + 1` })
        .where(eq(emailLoginCodes.email, email));
      return { user: null, error: "Kode tidak valid atau sudah kedaluwarsa." };
    }

    const [consumed] = await tx.delete(emailLoginCodes)
      .where(and(
        eq(emailLoginCodes.email, email),
        eq(emailLoginCodes.codeHash, record.codeHash),
        gt(emailLoginCodes.expiresAt, new Date()),
        lt(emailLoginCodes.attempts, 5),
      ))
      .returning({ email: emailLoginCodes.email });
    if (!consumed) {
      return { user: null, error: "Kode sudah digunakan. Minta kode baru." };
    }

    const [existingUser] = await tx.select({ role: users.role, deletedAt: users.deletedAt })
      .from(users).where(eq(users.email, email)).limit(1);
    if (existingUser?.role === "ADMIN" || existingUser?.deletedAt) {
      return { user: null, error: "Akun ini tidak dapat masuk melalui login pelanggan." };
    }

    const [user] = await tx.select({ id: users.id, role: users.role, deletedAt: users.deletedAt })
      .from(users).where(eq(users.email, email)).limit(1);
    if (!user || user.role !== "CUSTOMER" || user.deletedAt) {
      return { user: null, error: "Akun belum terdaftar. Silakan buat akun terlebih dahulu." };
    }

    await tx.update(users).set({ emailVerified: new Date() }).where(eq(users.id, user.id));
    return { user, error: null };
  });

  if (!outcome.user) {
    return Response.json({ error: outcome.error }, { status: 401 });
  }

  await createAccountSession(outcome.user.id);
  return Response.json({ ok: true, redirectTo: "/akun" });
}
