import { z } from "zod";
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { isUniqueViolation, db } from "@/lib/db";
import { auditLogs, emailLoginCodes, emailRegistrationCodes, passwordResetTokens, sessions, users } from "@/lib/db/schema";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import { normalizeIndonesianPhone } from "@/lib/indonesian-phone";

const updateCustomerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().trim().toLowerCase().max(254),
  phone: z.string().trim().max(30).optional(),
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
  let phone: string | null | undefined;
  if (parsed.data.phone !== undefined) {
    phone = parsed.data.phone
      ? normalizeIndonesianPhone(parsed.data.phone)
      : null;
    if (parsed.data.phone && !phone) {
      return Response.json({ error: "Masukkan nomor telepon Indonesia yang valid, misalnya 08xxxxxxxxxx atau +628xxxxxxxxxx." }, { status: 400 });
    }
  }

  const { id } = await params;
  const [existing] = await db.select({
    email: users.email,
    name: users.name,
    phone: users.whatsapp,
  }).from(users).where(and(
    eq(users.id, id), eq(users.role, "CUSTOMER"), isNull(users.deletedAt),
  )).limit(1);
  if (!existing) {
    return Response.json({ error: "Pelanggan tidak ditemukan atau sudah dinonaktifkan." }, { status: 404 });
  }

  try {
    const emailChanged = existing.email !== parsed.data.email;
    await db.transaction(async (tx) => {
      await tx.update(users).set({
        name: parsed.data.name,
        email: parsed.data.email,
        ...(phone !== undefined ? { whatsapp: phone } : {}),
        ...(emailChanged ? { emailVerified: null } : {}),
      }).where(eq(users.id, id));
      if (emailChanged) {
        await tx.delete(sessions).where(eq(sessions.userId, id));
        const changedEmails = [existing.email, parsed.data.email];
        await tx.delete(emailLoginCodes).where(inArray(emailLoginCodes.email, changedEmails));
        await tx.delete(emailRegistrationCodes).where(inArray(emailRegistrationCodes.email, changedEmails));
        await tx.delete(passwordResetTokens).where(inArray(passwordResetTokens.email, changedEmails));
      }
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "UPDATE",
        entity: "CUSTOMER",
        entityId: id,
        metadata: {
          email: parsed.data.email,
          changedFields: [
            ...(existing.email !== parsed.data.email ? ["email"] : []),
            ...(existing.name !== parsed.data.name ? ["name"] : []),
            ...(phone !== undefined && existing.phone !== phone ? ["phone"] : []),
          ],
        },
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
        action: "TRASH",
        entity: "CUSTOMER",
        entityId: id,
        metadata: { email: customer.email },
      });
    });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not move customer to trash:", error);
    return Response.json({ error: "Pelanggan gagal dipindahkan ke trash." }, { status: 500 });
  }
}

export async function POST(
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
  try {
    const restored = await db.transaction(async (tx) => {
      const [customer] = await tx.update(users)
        .set({ deletedAt: null })
        .where(and(eq(users.id, id), eq(users.role, "CUSTOMER"), isNotNull(users.deletedAt)))
        .returning({ id: users.id, email: users.email });
      if (!customer) return null;

      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "RESTORE",
        entity: "CUSTOMER",
        entityId: customer.id,
        metadata: { email: customer.email },
      });
      return customer;
    });
    if (!restored) {
      return Response.json({ error: "Pelanggan tidak ditemukan di trash." }, { status: 404 });
    }
    return Response.json({ ok: true });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return Response.json({ error: "Email sedang digunakan akun aktif lain; emailnya perlu diubah sebelum akun ini dipulihkan." }, { status: 409 });
    }
    console.error("Could not restore customer:", error);
    return Response.json({ error: "Pelanggan gagal dipulihkan." }, { status: 500 });
  }
}
