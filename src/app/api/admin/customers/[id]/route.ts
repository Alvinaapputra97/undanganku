import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { isUniqueViolation, db } from "@/lib/db";
import { auditLogs, sessions, users } from "@/lib/db/schema";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";

const updateCustomerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().trim().toLowerCase().max(254),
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
    return Response.json({ error: "Data pelanggan tidak valid." }, { status: 400 });
  }
  const parsed = updateCustomerSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data pelanggan tidak valid." }, { status: 400 });
  }

  const { id } = await params;
  const [existing] = await db.select({ email: users.email }).from(users).where(and(
    eq(users.id, id), eq(users.role, "CUSTOMER"), isNull(users.deletedAt),
  )).limit(1);
  if (!existing) {
    return Response.json({ error: "Pelanggan tidak ditemukan atau sudah dinonaktifkan." }, { status: 404 });
  }

  try {
    const emailChanged = existing.email !== parsed.data.email;
    await db.transaction(async (tx) => {
      await tx.update(users).set({
        ...parsed.data,
        ...(emailChanged ? { emailVerified: null } : {}),
      }).where(eq(users.id, id));
      if (emailChanged) await tx.delete(sessions).where(eq(sessions.userId, id));
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "UPDATE",
        entity: "CUSTOMER",
        entityId: id,
        metadata: { email: parsed.data.email },
      });
    });
    return Response.json({ ok: true });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return Response.json({ error: "Email tersebut sudah digunakan." }, { status: 409 });
    }
    console.error("Could not update customer:", error);
    return Response.json({ error: "Data pelanggan gagal diperbarui." }, { status: 500 });
  }
}

export async function DELETE(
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

  const { id } = await params;
  const [customer] = await db.select({ id: users.id, email: users.email }).from(users).where(and(
    eq(users.id, id), eq(users.role, "CUSTOMER"), isNull(users.deletedAt),
  )).limit(1);
  if (!customer) {
    return Response.json({ error: "Pelanggan tidak ditemukan atau sudah dinonaktifkan." }, { status: 404 });
  }

  try {
    await db.transaction(async (tx) => {
      await tx.update(users).set({ deletedAt: new Date() }).where(eq(users.id, id));
      await tx.delete(sessions).where(eq(sessions.userId, id));
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "DEACTIVATE",
        entity: "CUSTOMER",
        entityId: id,
        metadata: { email: customer.email },
      });
    });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not deactivate customer:", error);
    return Response.json({ error: "Pelanggan gagal dinonaktifkan." }, { status: 500 });
  }
}
