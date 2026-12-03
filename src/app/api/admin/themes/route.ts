import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, isUniqueViolation } from "@/lib/db";
import { auditLogs, invitationThemes, themeCategories } from "@/lib/db/schema";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import { isValidThemeImageUrl } from "@/lib/media-storage";

const themeSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(500).default(""),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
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
    return Response.json({ error: "Data tema tidak valid." }, { status: 400 });
  }

  const parsed = themeSchema.safeParse(payload);
  if (!parsed.success || (parsed.data.previewUrl && !isValidThemeImageUrl(parsed.data.previewUrl))) {
    return Response.json(
      { error: parsed.success ? "Gunakan URL HTTPS atau path gambar lokal yang valid." : parsed.error.issues[0]?.message ?? "Data tema tidak valid." },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const categorySlug = slugify(data.category);
  const themeSlug = `${slugify(data.name)}-${categorySlug}`;
  if (!categorySlug || !themeSlug) {
    return Response.json({ error: "Nama tema atau kategori tidak valid." }, { status: 400 });
  }

  try {
    const theme = await db.transaction(async (tx) => {
      let [category] = await tx.select({ id: themeCategories.id }).from(themeCategories)
        .where(eq(themeCategories.slug, categorySlug)).limit(1);
      if (!category) {
        [category] = await tx.insert(themeCategories).values({ name: data.category, slug: categorySlug })
          .onConflictDoNothing({ target: themeCategories.slug })
          .returning({ id: themeCategories.id });
        if (!category) {
          [category] = await tx.select({ id: themeCategories.id }).from(themeCategories)
            .where(eq(themeCategories.slug, categorySlug)).limit(1);
        }
      }
      if (!category) throw new Error("Theme category was not created.");

      const [created] = await tx.insert(invitationThemes).values({
        categoryId: category.id,
        name: data.name,
        slug: themeSlug,
        description: data.description || null,
        primaryColor: data.primaryColor,
        secondaryColor: data.secondaryColor,
        previewUrl: data.previewUrl || null,
        config: { style: "custom", ornaments: [], palette: [data.primaryColor, data.secondaryColor] },
      }).returning({ id: invitationThemes.id, name: invitationThemes.name, slug: invitationThemes.slug });
      if (!created) throw new Error("Invitation theme was not created.");
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "CREATE",
        entity: "THEME",
        entityId: created.id,
        metadata: { name: created.name, slug: created.slug },
      });
      return created;
    });

    return Response.json({ theme }, { status: 201 });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return Response.json({ error: "Tema dengan nama dan kategori tersebut sudah ada." }, { status: 409 });
    }
    console.error("Could not create theme:", error);
    return Response.json({ error: "Tema gagal disimpan ke database." }, { status: 500 });
  }
}
