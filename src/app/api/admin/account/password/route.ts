import { cookies } from "next/headers";
import { z } from "zod";
import { and, eq, ne } from "drizzle-orm";
import {
  ADMIN_SESSION_COOKIE,
  getAdminSession,
  hashPassword,
  hashSessionToken,
  isSameOrigin,
  verifyPassword,
} from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { auditLogs, sessions, users } from "@/lib/db/schema";

const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(256),
  newPassword: z.string().min(12).max(256),
}).superRefine((value, context) => {
  if (value.currentPassword === value.newPassword) {
    context.addIssue({ code: "custom", path: ["newPassword"], message: "Password baru harus berbeda dari password saat ini." });
  }
});

export async function PATCH(request: Request) {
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
  if (!verifyPassword(parsed.data.currentPassword, admin.passwordHash)) {
    return Response.json({ error: "Password saat ini tidak sesuai." }, { status: 403 });
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!token || !/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    return Response.json({ error: "Sesi admin tidak valid. Silakan login kembali." }, { status: 401 });
  }
  const currentSessionToken = hashSessionToken(token);

  try {
    await db.transaction(async (tx) => {
      const [updatedAdmin] = await tx.update(users)
        .set({ passwordHash: hashPassword(parsed.data.newPassword) })
        .where(and(eq(users.id, admin.id), eq(users.role, "ADMIN")))
        .returning({ id: users.id });
      if (!updatedAdmin) {
        throw new Error("Admin account no longer exists.");
      }
      await tx.delete(sessions).where(and(
        eq(sessions.userId, admin.id),
        ne(sessions.sessionToken, currentSessionToken),
      ));
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "PASSWORD_CHANGE_SELF",
        entity: "USER",
        entityId: admin.id,
        metadata: { sessionsRevoked: true },
      });
    });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not change admin password:", error);
    return Response.json({ error: "Password admin gagal diperbarui." }, { status: 500 });
  }
}
