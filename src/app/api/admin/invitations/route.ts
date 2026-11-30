import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const invitationSchema = z.object({
  title: z.string().trim().min(2).max(120),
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
    const invitation = await prisma.invitation.create({
      data: {
        ownerId: admin.id,
        title: parsed.data.title,
        slug: `${baseSlug}-${randomUUID().slice(0, 8)}`,
      },
      select: { id: true, title: true, slug: true },
    });
    return Response.json({ invitation }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return Response.json({ error: "Undangan dengan nama tersebut sudah ada." }, { status: 409 });
    }
    console.error("Could not create invitation:", error);
    return Response.json({ error: "Undangan gagal disimpan ke database." }, { status: 500 });
  }
}
