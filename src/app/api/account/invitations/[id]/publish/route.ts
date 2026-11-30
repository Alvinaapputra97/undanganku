import { getAccountSession } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  const user = await getAccountSession();
  if (!user) return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  const { id } = await params;
  const [invitation, activeSubscription] = await Promise.all([
    prisma.invitation.findFirst({
      where: { id, ownerId: user.id, deletedAt: null },
      include: { events: true },
    }),
    prisma.subscription.findFirst({
      where: { userId: user.id, isActive: true, endsAt: { gt: new Date() } },
      select: { id: true },
    }),
  ]);
  if (!invitation) return Response.json({ error: "Undangan tidak ditemukan." }, { status: 404 });
  if (!activeSubscription) return Response.json({ error: "Plan aktif diperlukan untuk menerbitkan undangan." }, { status: 402 });
  if (!invitation.brideName || !invitation.groomName || invitation.events.length === 0) {
    return Response.json({ error: "Isi nama kedua mempelai dan minimal satu acara sebelum menerbitkan undangan." }, { status: 400 });
  }

  await prisma.invitation.update({
    where: { id },
    data: { status: "PUBLISHED", publishedAt: new Date() },
  });
  return Response.json({ ok: true, url: `/undangan/${invitation.slug}` });
}
