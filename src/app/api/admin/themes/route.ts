import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const themeSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(500).default(""),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  previewUrl: z.string().trim().min(1).max(2048),
});

function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function validImageUrl(value: string) {
  if (value.startsWith("/images/")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com";
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  if (!(await getAdminSession())) {
    return Response.json({ error: "Silakan login sebagai admin." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Data tema tidak valid." }, { status: 400 });
  }

  const parsed = themeSchema.safeParse(payload);
  if (!parsed.success || !validImageUrl(parsed.data?.previewUrl ?? "")) {
    return Response.json(
      { error: parsed.success ? "Gambar harus berasal dari Cloudinary atau folder gambar lokal." : parsed.error.issues[0]?.message ?? "Data tema tidak valid." },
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
    const category = await prisma.themeCategory.upsert({
      where: { slug: categorySlug },
      update: {},
      create: { name: data.category, slug: categorySlug },
    });

    const theme = await prisma.invitationTheme.create({
      data: {
        categoryId: category.id,
        name: data.name,
        slug: themeSlug,
        description: data.description || null,
        primaryColor: data.primaryColor,
        secondaryColor: data.secondaryColor,
        previewUrl: data.previewUrl,
        config: {
          style: "custom",
          ornaments: [],
          palette: [data.primaryColor, data.secondaryColor],
        },
      },
      select: { id: true, name: true, slug: true },
    });

    return Response.json({ theme }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return Response.json({ error: "Tema dengan nama dan kategori tersebut sudah ada." }, { status: 409 });
    }
    console.error("Could not create theme:", error);
    return Response.json({ error: "Tema gagal disimpan ke database." }, { status: 500 });
  }
}
