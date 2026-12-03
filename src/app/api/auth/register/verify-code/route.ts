import { createHmac, timingSafeEqual } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { createAccountSession } from "@/lib/account-auth";
import { isSameOrigin, sessionSecret } from "@/lib/admin-auth";
import { db, isUniqueViolation } from "@/lib/db";
import { auditLogs, emailLoginCodes, emailRegistrationCodes, passwordResetTokens, users } from "@/lib/db/schema";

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
  const submittedHash = hashCode(email, parsed.data.code);
  try {
    const user = await db.transaction(async (tx) => {
      const [record] = await tx.select().from(emailRegistrationCodes)
        .where(eq(emailRegistrationCodes.email, email)).limit(1);
      if (!record || !record.whatsapp || record.expiresAt <= new Date() || record.attempts >= 5) {
        if (record) await tx.delete(emailRegistrationCodes).where(eq(emailRegistrationCodes.email, email));
        return null;
      }

      const expectedHash = Buffer.from(record.codeHash, "hex");
      const valid = expectedHash.length === submittedHash.length && timingSafeEqual(expectedHash, submittedHash);
      if (!valid) {
        await tx.update(emailRegistrationCodes)
          .set({ attempts: sql`${emailRegistrationCodes.attempts} + 1` })
          .where(eq(emailRegistrationCodes.email, email));
        return null;
      }

      const [consumed] = await tx.delete(emailRegistrationCodes)
        .where(and(
          eq(emailRegistrationCodes.email, email),
          eq(emailRegistrationCodes.codeHash, record.codeHash),
          gt(emailRegistrationCodes.expiresAt, new Date()),
          lt(emailRegistrationCodes.attempts, 5),
        ))
        .returning({ email: emailRegistrationCodes.email });
      if (!consumed) return null;

      const [user] = await tx.insert(users).values({
          name: record.name,
          email,
          whatsapp: record.whatsapp,
          passwordHash: record.passwordHash,
          emailVerified: new Date(),
          role: "CUSTOMER",
        }).returning({ id: users.id });
      if (!user) throw new Error("Registered user was not created.");
      await tx.insert(auditLogs).values({
        actorId: user.id,
        action: "REGISTER",
        entity: "USER",
        entityId: user.id,
      });
      await tx.delete(emailLoginCodes).where(eq(emailLoginCodes.email, email));
      await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.email, email));
      return user;
    });

    if (!user) {
      return Response.json({ error: "Kode tidak valid atau sudah kedaluwarsa." }, { status: 401 });
    }

    await createAccountSession(user.id);
    return Response.json({ ok: true, redirectTo: "/akun" }, { status: 201 });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return Response.json({ error: "Email sudah terdaftar. Silakan masuk." }, { status: 409 });
    }
    console.error("Could not verify customer registration:", error);
    return Response.json({ error: "Verifikasi pendaftaran gagal. Coba kembali." }, { status: 500 });
  }
}
