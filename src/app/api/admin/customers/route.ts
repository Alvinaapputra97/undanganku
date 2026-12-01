import { z } from "zod";
import { eq } from "drizzle-orm";
import { isUniqueViolation } from "@/lib/db";
import { db } from "@/lib/db";
import { auditLogs, emailLoginCodes, emailRegistrationCodes, passwordResetTokens, users } from "@/lib/db/schema";
import { getAdminSession, hashPassword, isSameOrigin } from "@/lib/admin-auth";
import { normalizeIndonesianPhone } from "@/lib/indonesian-phone";

const createCustomerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().trim().toLowerCase().max(254),
  phone: z.string().trim().min(1).max(30),
  password: z.string().min(12).max(256),
});

export async function POST(request: Request) {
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
  const parsed = createCustomerSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data pelanggan tidak valid." }, { status: 400 });
  }
  const phone = normalizeIndonesianPhone(parsed.data.phone);
  if (!phone) {
    return Response.json({ error: "Masukkan nomor telepon Indonesia yang valid, misalnya 08xxxxxxxxxx atau +628xxxxxxxxxx." }, { status: 400 });
  }

  try {
    const customer = await db.transaction(async (tx) => {
      const [created] = await tx.insert(users).values({
        name: parsed.data.name,
        email: parsed.data.email,
        whatsapp: phone,
        passwordHash: hashPassword(parsed.data.password),
        emailVerified: new Date(),
        role: "CUSTOMER",
      }).returning({ id: users.id, name: users.name, email: users.email, createdAt: users.createdAt });
      if (!created) throw new Error("Customer was not created.");
      await tx.delete(emailLoginCodes).where(eq(emailLoginCodes.email, created.email));
      await tx.delete(emailRegistrationCodes).where(eq(emailRegistrationCodes.email, created.email));
      await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.email, created.email));
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "CREATE",
        entity: "CUSTOMER",
        entityId: created.id,
        metadata: { email: created.email },
      });
      return created;
    });
    return Response.json({ customer }, { status: 201 });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return Response.json({ error: "Email tersebut sudah digunakan." }, { status: 409 });
    }
    console.error("Could not create customer:", error);
    return Response.json({ error: "Pelanggan gagal dibuat." }, { status: 500 });
  }
}
