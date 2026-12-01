import { getAccountSession } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { invitationEvents, invitations, subscriptions } from "@/lib/db/schema";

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
  const [invitation, [activeSubscription], event] = await Promise.all([
    db.select().from(invitations).where(and(
      eq(invitations.id, id), eq(invitations.ownerId, user.id), isNull(invitations.deletedAt),
    )).limit(1).then((rows) => rows[0]),
    db.select({ id: subscriptions.id }).from(subscriptions).where(and(
      eq(subscriptions.userId, user.id),
      eq(subscriptions.isActive, true),
      gt(subscriptions.endsAt, new Date()),
    )).limit(1),
    db.select({ id: invitationEvents.id }).from(invitationEvents)
      .where(eq(invitationEvents.invitationId, id)).limit(1).then((rows) => rows[0]),
  ]);
  if (!invitation) return Response.json({ error: "Undangan tidak ditemukan." }, { status: 404 });
  if (!activeSubscription) return Response.json({ error: "Plan aktif diperlukan untuk menerbitkan undangan." }, { status: 402 });
  if (!invitation.brideName || !invitation.groomName || !event) {
    return Response.json({ error: "Isi nama kedua mempelai dan minimal satu acara sebelum menerbitkan undangan." }, { status: 400 });
  }

  await db.update(invitations).set({ status: "PUBLISHED", publishedAt: new Date() })
    .where(eq(invitations.id, id));
  return Response.json({ ok: true, url: `/undangan/${invitation.slug}` });
}
