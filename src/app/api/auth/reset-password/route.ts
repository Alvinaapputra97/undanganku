import { createHash, timingSafeEqual } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { hashPassword, isSameOrigin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { auditLogs, passwordResetTokens, sessions, users } from "@/lib/db/schema";

const resetSchema = z.object({
  email: z.string().trim().email().max(254),
  token: z.string().regex(/^[A-Za-z0-9_-]{40,60}$/),
  password: z.string().min(12).max(256),
});

type ResetResult = "success" | "invalid" | "expired" | "restricted";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Data reset password tidak valid." }, { status: 400 });
  }
  const parsed = resetSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data reset password tidak valid." }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const submittedHash = createHash("sha256").update(parsed.data.token).digest();
  const result = await db.transaction(async (tx): Promise<ResetResult> => {
    const [reset] = await tx.select().from(passwordResetTokens)
      .where(eq(passwordResetTokens.email, email)).limit(1);
    if (!reset || reset.expiresAt <= new Date() || reset.attempts >= 5) {
      if (reset) await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.email, email));
      return "expired";
    }

    const expectedHash = Buffer.from(reset.tokenHash, "hex");
    const valid = expectedHash.length === submittedHash.length && timingSafeEqual(expectedHash, submittedHash);
    if (!valid) {
      await tx.update(passwordResetTokens)
        .set({ attempts: sql`${passwordResetTokens.attempts} + 1` })
        .where(eq(passwordResetTokens.email, email));
      return "invalid";
    }

    const [user] = await tx.select({ id: users.id, role: users.role })
      .from(users).where(and(eq(users.email, email), isNull(users.deletedAt))).limit(1);
    if (!user || user.role !== "CUSTOMER") {
      await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.email, email));
      return "restricted";
    }

    await tx.update(users).set({ passwordHash: hashPassword(parsed.data.password) }).where(eq(users.id, user.id));
    await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.email, email));
    await tx.delete(sessions).where(eq(sessions.userId, user.id));
    await tx.insert(auditLogs).values({
      actorId: user.id,
      action: "PASSWORD_RESET",
      entity: "USER",
      entityId: user.id,
      metadata: { channel: "EMAIL", sessionsRevoked: true },
    });
    return "success";
  });

  if (result !== "success") {
    return Response.json(
      { error: result === "restricted" ? "Akun ini tidak dapat direset sebagai akun pelanggan." : "Tautan reset tidak valid, kedaluwarsa, atau sudah digunakan." },
      { status: 400 },
    );
  }
  return Response.json({ ok: true, redirectTo: "/login?reset=success" });
}
