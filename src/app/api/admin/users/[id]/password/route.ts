import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { getAdminSession, hashPassword, isSameOrigin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import {
  auditLogs,
  emailLoginCodes,
  emailRegistrationCodes,
  passwordResetTokens,
  sessions,
  users,
} from "@/lib/db/schema";

const passwordSchema = z.object({
  password: z.string().min(12).max(256),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  const admin = await getAdminSession();
  if (!admin) {
    return Response.json({ error: "Silakan login sebagai admin." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Data password tidak valid." }, { status: 400 });
  }
  const parsed = passwordSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data password tidak valid." }, { status: 400 });
  }

  const { id } = await params;
  try {
    const updated = await db.transaction(async (tx) => {
      const [customer] = await tx.select({ id: users.id, email: users.email })
        .from(users)
        .where(and(eq(users.id, id), eq(users.role, "CUSTOMER"), isNull(users.deletedAt)))
        .limit(1);
      if (!customer) return null;

      await tx.update(users).set({ passwordHash: hashPassword(parsed.data.password) }).where(eq(users.id, id));
      await tx.delete(sessions).where(eq(sessions.userId, id));
      await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.email, customer.email));
      await tx.delete(emailLoginCodes).where(eq(emailLoginCodes.email, customer.email));
      await tx.delete(emailRegistrationCodes).where(eq(emailRegistrationCodes.email, customer.email));
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "PASSWORD_RESET",
        entity: "USER",
        entityId: customer.id,
        metadata: { email: customer.email, sessionsRevoked: true },
      });
      return customer.id;
    });

    if (!updated) {
      return Response.json({ error: "Akun pelanggan tidak ditemukan atau sudah dinonaktifkan." }, { status: 404 });
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not reset customer password:", error);
    return Response.json({ error: "Password gagal diperbarui." }, { status: 500 });
  }
}
