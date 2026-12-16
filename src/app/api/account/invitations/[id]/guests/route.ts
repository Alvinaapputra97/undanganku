import { randomBytes } from "node:crypto";
import { z } from "zod";
import { and, asc, count, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { getAccountSession, hasActiveAccountSubscription } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { guestCheckIns, guests, invitations, subscriptionPlans, subscriptions } from "@/lib/db/schema";

const guestSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).optional().default(""),
  maxCompanions: z.coerce.number().int().min(0).max(20),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getAccountSession();
  if (!user) return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  const { id } = await params;
  if (!(await hasActiveAccountSubscription(user.id, id))) {
    return Response.json({ error: "Masa aktif paket berakhir. Perpanjang paket untuk mengelola tamu." }, { status: 402 });
  }
  const [invitation] = await db.select({ id: invitations.id }).from(invitations).where(and(
    eq(invitations.id, id), eq(invitations.ownerId, user.id), isNull(invitations.deletedAt),
  )).limit(1);
  if (!invitation) return Response.json({ error: "Undangan tidak ditemukan." }, { status: 404 });

  const guestRows = await db.select({
    id: guests.id,
    name: guests.name,
    phone: guests.phone,
    token: guests.token,
    maxCompanions: guests.maxCompanions,
    attendeeCount: guestCheckIns.attendeeCount,
    checkedInAt: guestCheckIns.checkedInAt,
  }).from(guests)
    .leftJoin(guestCheckIns, eq(guestCheckIns.guestId, guests.id))
    .where(and(eq(guests.invitationId, id), isNull(guests.deletedAt)))
    .orderBy(desc(guestCheckIns.checkedInAt), asc(guests.name));
  return Response.json({
    guests: guestRows.map((guest) => ({
      id: guest.id,
      name: guest.name,
      phone: guest.phone,
      token: guest.token,
      maxCompanions: guest.maxCompanions,
      checkIn: guest.checkedInAt
        ? { attendeeCount: guest.attendeeCount ?? 1, checkedInAt: guest.checkedInAt.toISOString() }
        : null,
    })),
  });
}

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

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Data tamu tidak valid." }, { status: 400 });
  }
  const parsed = guestSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data tamu tidak valid." }, { status: 400 });
  }
  try {
    const guest = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT id FROM invitations WHERE id = ${id} AND "ownerId" = ${user.id} FOR UPDATE`);
      const [invitation] = await tx.select({ id: invitations.id }).from(invitations).where(and(
        eq(invitations.id, id), eq(invitations.ownerId, user.id), isNull(invitations.deletedAt),
      )).limit(1);
      if (!invitation) throw new Error("INVITATION_NOT_FOUND");

      let [subscription] = await tx.select({ guestLimit: subscriptionPlans.guestLimit })
        .from(subscriptions).innerJoin(subscriptionPlans, eq(subscriptions.planId, subscriptionPlans.id))
        .where(and(
          eq(subscriptions.userId, user.id),
          eq(subscriptions.invitationId, id),
          eq(subscriptions.isActive, true),
          gt(subscriptions.endsAt, new Date()),
        )).limit(1);
      if (!subscription) {
        [subscription] = await tx.select({ guestLimit: subscriptionPlans.guestLimit })
          .from(subscriptions).innerJoin(subscriptionPlans, eq(subscriptions.planId, subscriptionPlans.id))
          .where(and(
            eq(subscriptions.userId, user.id),
            eq(subscriptions.isActive, true),
            gt(subscriptions.endsAt, new Date()),
          ))
          .orderBy(desc(subscriptions.endsAt)).limit(1);
      }
      if (!subscription) throw new Error("ACTIVE_PLAN_REQUIRED");

      const [guestCount] = await tx.select({ count: count() }).from(guests).where(and(
        eq(guests.invitationId, id), isNull(guests.deletedAt),
      ));
      if (guestCount.count >= subscription.guestLimit) throw new Error("GUEST_LIMIT_REACHED");

      const [created] = await tx.insert(guests).values({
        invitationId: id,
        name: parsed.data.name,
        phone: parsed.data.phone || null,
        maxCompanions: parsed.data.maxCompanions,
        token: randomBytes(32).toString("base64url"),
      }).returning({
        id: guests.id,
        name: guests.name,
        phone: guests.phone,
        token: guests.token,
        maxCompanions: guests.maxCompanions,
      });
      if (!created) throw new Error("Guest was not created.");
      return created;
    });
    return Response.json({ guest: { ...guest, checkIn: null } }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "INVITATION_NOT_FOUND") {
      return Response.json({ error: "Undangan tidak ditemukan." }, { status: 404 });
    }
    if (error instanceof Error && error.message === "ACTIVE_PLAN_REQUIRED") {
      return Response.json({ error: "Plan aktif diperlukan untuk menambah tamu." }, { status: 402 });
    }
    if (error instanceof Error && error.message === "GUEST_LIMIT_REACHED") {
      return Response.json({ error: "Kuota tamu plan sudah habis." }, { status: 409 });
    }
    console.error("Could not create account guest:", error);
    return Response.json({ error: "Tamu gagal disimpan." }, { status: 500 });
  }
}
