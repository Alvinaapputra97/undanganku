import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getAccountSession } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const invitationSchema = z.object({
  title: z.string().trim().min(2).max(120),
  themeId: z.string().min(1).max(64),
});

function slugify(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  const user = await getAccountSession();
  if (!user) return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Data undangan tidak valid." }, { status: 400 });
  }
  const parsed = invitationSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data undangan tidak valid." }, { status: 400 });
  }

  const [activeSubscription, theme] = await Promise.all([
    prisma.subscription.findFirst({
      where: { userId: user.id, isActive: true, endsAt: { gt: new Date() } },
      select: { id: true },
    }),
    prisma.invitationTheme.findFirst({
      where: { id: parsed.data.themeId, isActive: true, deletedAt: null },
      select: { id: true },
    }),
  ]);
  if (!activeSubscription) {
    return Response.json({ error: "Pilih dan selesaikan pembayaran plan terlebih dahulu." }, { status: 402 });
  }
  if (!theme) return Response.json({ error: "Tema tidak tersedia." }, { status: 404 });

  const baseSlug = slugify(parsed.data.title);
  if (!baseSlug) return Response.json({ error: "Nama undangan tidak valid." }, { status: 400 });

  try {
    const invitation = await prisma.invitation.create({
      data: {
        ownerId: user.id,
        title: parsed.data.title,
        slug: `${baseSlug}-${randomUUID().slice(0, 8)}`,
        themeId: theme.id,
      },
      select: { id: true, title: true, slug: true, status: true },
    });
    return Response.json({ invitation }, { status: 201 });
  } catch (error) {
    console.error("Could not create customer invitation:", error);
    return Response.json({ error: "Undangan gagal disimpan." }, { status: 500 });
  }
}
