import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { hashPassword, isSameOrigin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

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
  const result = await prisma.$transaction(async (tx): Promise<ResetResult> => {
    const reset = await tx.passwordResetToken.findUnique({ where: { email } });
    if (!reset || reset.expiresAt <= new Date() || reset.attempts >= 5) {
      if (reset) await tx.passwordResetToken.delete({ where: { email } });
      return "expired";
    }

    const expectedHash = Buffer.from(reset.tokenHash, "hex");
    const valid = expectedHash.length === submittedHash.length && timingSafeEqual(expectedHash, submittedHash);
    if (!valid) {
      await tx.passwordResetToken.update({ where: { email }, data: { attempts: { increment: 1 } } });
      return "invalid";
    }

    const user = await tx.user.findUnique({ where: { email }, select: { id: true, role: true, deletedAt: true } });
    if (!user || user.role !== "CUSTOMER" || user.deletedAt) {
      await tx.passwordResetToken.delete({ where: { email } });
      return "restricted";
    }

    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash: hashPassword(parsed.data.password) },
    });
    await tx.passwordResetToken.delete({ where: { email } });
    await tx.session.deleteMany({ where: { userId: user.id } });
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
