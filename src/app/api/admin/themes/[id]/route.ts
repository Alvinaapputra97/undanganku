import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { db, isUniqueViolation } from "@/lib/db";
import { auditLogs, invitationThemes, themeCategories } from "@/lib/db/schema";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import { isValidThemeImageUrl } from "@/lib/media-storage";

const activeSchema = z.object({ isActive: z.boolean() });
const themeSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(500),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable(),
  previewUrl: z.string().trim().max(2048).nullable().optional(),
});

function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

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
    return Response.json({ error: "Data tema tidak valid." }, { status: 400 });
  }
  const { id } = await params;
  try {
    const activeUpdate = activeSchema.safeParse(payload);
    if (activeUpdate.success) {
      const updated = await db.transaction(async (tx) => {
        const [result] = await tx.update(invitationThemes).set({ isActive: activeUpdate.data.isActive })
          .where(and(eq(invitationThemes.id, id), isNull(invitationThemes.deletedAt)))
          .returning({ id: invitationThemes.id });
        if (result) {
          await tx.insert(auditLogs).values({
            actorId: admin.id,
            action: activeUpdate.data.isActive ? "ACTIVATE" : "DEACTIVATE",
            entity: "THEME",
            entityId: id,
          });
        }
        return result ? 1 : 0;
      });
      if (updated === 0) return Response.json({ error: "Tema tidak ditemukan." }, { status: 404 });
      return Response.json({ ok: true });
    }

    const parsed = themeSchema.safeParse(payload);
    if (!parsed.success) {
      return Response.json({ error: parsed.error.issues[0]?.message ?? "Data tema tidak valid." }, { status: 400 });
    }
    if (parsed.data.previewUrl && !isValidThemeImageUrl(parsed.data.previewUrl)) {
      return Response.json({ error: "Gunakan URL HTTPS atau path gambar lokal yang valid." }, { status: 400 });
    }

    const categorySlug = slugify(parsed.data.category);
    if (!categorySlug || !slugify(parsed.data.name)) {
      return Response.json({ error: "Nama tema atau kategori tidak valid." }, { status: 400 });
    }
    const [theme] = await db.select({ id: invitationThemes.id, previewUrl: invitationThemes.previewUrl })
      .from(invitationThemes).where(and(
        eq(invitationThemes.id, id), isNull(invitationThemes.deletedAt),
      )).limit(1);
    if (!theme) {
      return Response.json({ error: "Tema tidak ditemukan." }, { status: 404 });
    }

    await db.transaction(async (tx) => {
      const [category] = await tx.insert(themeCategories)
        .values({ name: parsed.data.category, slug: categorySlug })
        .onConflictDoUpdate({
          target: themeCategories.slug,
          set: { name: parsed.data.category },
        })
        .returning({ id: themeCategories.id });
      if (!category) throw new Error("Theme category was not created.");
      const [updated] = await tx.update(invitationThemes).set({
          categoryId: category.id,
          name: parsed.data.name,
          description: parsed.data.description || null,
          primaryColor: parsed.data.primaryColor,
          secondaryColor: parsed.data.secondaryColor,
          previewUrl: parsed.data.previewUrl === undefined ? theme.previewUrl : parsed.data.previewUrl,
          config: {
            style: "custom",
            ornaments: [],
            palette: [parsed.data.primaryColor, parsed.data.secondaryColor].filter((color): color is string => color !== null),
          },
        }).where(and(eq(invitationThemes.id, id), isNull(invitationThemes.deletedAt)))
        .returning({ id: invitationThemes.id });
      if (!updated) throw new Error("THEME_NOT_FOUND");
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "UPDATE",
        entity: "THEME",
        entityId: id,
        metadata: { name: parsed.data.name, category: parsed.data.category },
      });
    });
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "THEME_NOT_FOUND") {
      return Response.json({ error: "Tema tidak ditemukan." }, { status: 404 });
    }
    if (isUniqueViolation(error)) {
      return Response.json({ error: "Nama tema atau kategori tersebut sudah digunakan." }, { status: 409 });
    }
    console.error("Could not update theme:", error);
    return Response.json({ error: "Status tema gagal diperbarui." }, { status: 500 });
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
  try {
    const archived = await db.transaction(async (tx) => {
      const [theme] = await tx.update(invitationThemes).set({ isActive: false, deletedAt: new Date() })
        .where(and(eq(invitationThemes.id, id), isNull(invitationThemes.deletedAt)))
        .returning({ id: invitationThemes.id, name: invitationThemes.name });
      if (!theme) return false;
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "ARCHIVE",
        entity: "THEME",
        entityId: id,
        metadata: { name: theme.name },
      });
      return true;
    });
    if (!archived) return Response.json({ error: "Tema tidak ditemukan." }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not archive theme:", error);
    return Response.json({ error: "Tema gagal diarsipkan." }, { status: 500 });
  }
}
