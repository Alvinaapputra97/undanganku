import { randomUUID } from "node:crypto";
import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { isUniqueViolation, db } from "@/lib/db";
import { auditLogs, invitationThemes, invitations, users } from "@/lib/db/schema";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";

const invitationSchema = z.object({
  title: z.string().trim().min(2).max(120),
  ownerId: z.string().min(1).max(64).optional(),
  themeId: z.string().min(1).max(64).nullable().optional(),
});

function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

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
    return Response.json({ error: "Data undangan tidak valid." }, { status: 400 });
  }
  const parsed = invitationSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Nama undangan tidak valid." }, { status: 400 });
  }

  const baseSlug = slugify(parsed.data.title);
  if (!baseSlug) {
    return Response.json({ error: "Nama undangan tidak valid." }, { status: 400 });
  }

  try {
    let ownerId = admin.id;
    if (parsed.data.ownerId) {
      const [owner] = await db.select({ id: users.id }).from(users).where(and(
        eq(users.id, parsed.data.ownerId), eq(users.role, "CUSTOMER"), isNull(users.deletedAt),
      )).limit(1);
      if (!owner) {
        return Response.json({ error: "Pelanggan tidak ditemukan atau sudah dinonaktifkan." }, { status: 404 });
      }
      ownerId = owner.id;
    }

    if (parsed.data.themeId) {
      const [theme] = await db.select({ id: invitationThemes.id }).from(invitationThemes).where(and(
        eq(invitationThemes.id, parsed.data.themeId),
        eq(invitationThemes.isActive, true),
        isNull(invitationThemes.deletedAt),
      )).limit(1);
      if (!theme) {
        return Response.json({ error: "Tema tidak ditemukan atau tidak aktif." }, { status: 404 });
      }
    }

    const invitation = await db.transaction(async (tx) => {
      const [created] = await tx.insert(invitations).values({
        ownerId,
        title: parsed.data.title,
        slug: `${baseSlug}-${randomUUID().slice(0, 8)}`,
        ...(parsed.data.themeId ? { themeId: parsed.data.themeId } : {}),
      }).returning({ id: invitations.id, title: invitations.title, slug: invitations.slug });
      if (!created) throw new Error("Invitation was not created.");
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "CREATE",
        entity: "INVITATION",
        entityId: created.id,
        metadata: { ownerId, title: created.title },
      });
      return created;
    });
    return Response.json({ invitation }, { status: 201 });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return Response.json({ error: "Undangan dengan nama tersebut sudah ada." }, { status: 409 });
    }
    console.error("Could not create invitation:", error);
    return Response.json({ error: "Undangan gagal disimpan ke database." }, { status: 500 });
  }
}
