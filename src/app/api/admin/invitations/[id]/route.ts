import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLogs, invitationThemes, invitations } from "@/lib/db/schema";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";

const updateSchema = z.object({
  title: z.string().trim().min(2).max(120),
  themeId: z.string().min(1).max(64).nullable(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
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
    return Response.json({ error: "Data undangan tidak valid." }, { status: 400 });
  }
  const parsed = updateSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data undangan tidak valid." }, { status: 400 });
  }

  const { id } = await params;
  const [current] = await db.select({ id: invitations.id, status: invitations.status })
    .from(invitations).where(and(eq(invitations.id, id), isNull(invitations.deletedAt))).limit(1);
  if (!current) {
    return Response.json({ error: "Undangan tidak ditemukan." }, { status: 404 });
  }

  if (parsed.data.themeId) {
    const [theme] = await db.select({ id: invitationThemes.id }).from(invitationThemes)
      .where(and(eq(invitationThemes.id, parsed.data.themeId), isNull(invitationThemes.deletedAt))).limit(1);
    if (!theme) {
      return Response.json({ error: "Tema tidak ditemukan." }, { status: 404 });
    }
  }

  try {
    const updated = await db.transaction(async (tx) => {
      const [invitation] = await tx.update(invitations).set({
        title: parsed.data.title,
        themeId: parsed.data.themeId,
        status: parsed.data.status,
        ...(parsed.data.status === "PUBLISHED" && current.status !== "PUBLISHED"
          ? { publishedAt: new Date() }
          : {}),
      }).where(eq(invitations.id, id)).returning({
        id: invitations.id,
        title: invitations.title,
        status: invitations.status,
        themeId: invitations.themeId,
        slug: invitations.slug,
      });
      if (!invitation) throw new Error("INVITATION_NOT_FOUND");
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: parsed.data.status === "ARCHIVED" ? "ARCHIVE" : "UPDATE",
        entity: "INVITATION",
        entityId: id,
        metadata: { status: parsed.data.status, themeId: parsed.data.themeId },
      });
      return invitation;
    });
    return Response.json({ invitation: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "INVITATION_NOT_FOUND") {
      return Response.json({ error: "Undangan tidak ditemukan." }, { status: 404 });
    }
    console.error("Could not update invitation:", error);
    return Response.json({ error: "Undangan gagal diperbarui." }, { status: 500 });
  }
}
