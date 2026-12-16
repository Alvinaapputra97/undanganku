import { randomBytes } from "node:crypto";
import { z } from "zod";
import { and, asc, count, desc, eq, isNull, sum } from "drizzle-orm";
import { isUniqueViolation, db } from "@/lib/db";
import { auditLogs, guestCheckIns, guests, invitationGuestbookEntries, invitations, rsvps } from "@/lib/db/schema";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";

const guestSchema = z.object({
  invitationId: z.string().min(1).max(64),
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).optional().default(""),
  maxCompanions: z.coerce.number().int().min(0).max(20),
});

const updateGuestSchema = guestSchema.extend({
  guestId: z.string().min(1).max(64),
});

const guestReferenceSchema = z.object({
  invitationId: z.string().min(1).max(64),
  guestId: z.string().min(1).max(64),
});

const pageSize = 20;

function requestedPage(value: string | null) {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? Math.max(1, parsed) : 1;
}

export async function GET(request: Request) {
  if (!(await getAdminSession())) {
    return Response.json({ error: "Silakan login sebagai admin." }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const invitationId = params.get("invitationId");
  if (!invitationId) {
    return Response.json({ error: "Undangan harus dipilih." }, { status: 400 });
  }

  const [guestTotalRows, guestbookTotalRows, rsvpTotalRows, checkInSummary] = await Promise.all([
    db.select({ value: count() }).from(guests)
      .where(eq(guests.invitationId, invitationId))
      .then(([row]) => row.value),
    db.select({ value: count() }).from(invitationGuestbookEntries)
      .where(eq(invitationGuestbookEntries.invitationId, invitationId))
      .then(([row]) => row.value),
    db.select({ value: count() }).from(rsvps).where(eq(rsvps.invitationId, invitationId))
      .then(([row]) => row.value),
    db.select({
      checkedInCount: count(guestCheckIns.guestId),
      attendeeCount: sum(guestCheckIns.attendeeCount),
    }).from(guestCheckIns)
      .innerJoin(guests, eq(guestCheckIns.guestId, guests.id))
      .where(and(eq(guests.invitationId, invitationId), isNull(guests.deletedAt)))
      .then(([row]) => row),
  ]);
  const guestPageCount = Math.max(1, Math.ceil(guestTotalRows / pageSize));
  const guestbookPageCount = Math.max(1, Math.ceil(guestbookTotalRows / pageSize));
  const rsvpPageCount = Math.max(1, Math.ceil(rsvpTotalRows / pageSize));
  const guestPage = Math.min(requestedPage(params.get("guestPage")), guestPageCount);
  const guestbookPage = Math.min(requestedPage(params.get("guestbookPage")), guestbookPageCount);
  const rsvpPage = Math.min(requestedPage(params.get("rsvpPage")), rsvpPageCount);
  const [guestRows, guestbookEntries, rsvpRows] = await Promise.all([
    db.select({
      id: guests.id,
      name: guests.name,
      phone: guests.phone,
      token: guests.token,
      maxCompanions: guests.maxCompanions,
      deletedAt: guests.deletedAt,
      attendeeCount: guestCheckIns.attendeeCount,
      checkedInAt: guestCheckIns.checkedInAt,
    }).from(guests)
      .leftJoin(guestCheckIns, eq(guestCheckIns.guestId, guests.id))
      .where(eq(guests.invitationId, invitationId))
      .orderBy(desc(guestCheckIns.checkedInAt), asc(guests.name))
      .limit(pageSize)
      .offset((guestPage - 1) * pageSize),
    db.select({
      id: invitationGuestbookEntries.id,
      name: invitationGuestbookEntries.name,
      address: invitationGuestbookEntries.address,
      createdAt: invitationGuestbookEntries.createdAt,
    }).from(invitationGuestbookEntries)
      .where(eq(invitationGuestbookEntries.invitationId, invitationId))
      .orderBy(desc(invitationGuestbookEntries.createdAt))
      .limit(pageSize)
      .offset((guestbookPage - 1) * pageSize),
    db.select({
      id: rsvps.id,
      guestName: rsvps.guestName,
      status: rsvps.status,
      message: rsvps.message,
      confirmedAt: rsvps.confirmedAt,
      createdAt: rsvps.createdAt,
    }).from(rsvps)
      .where(eq(rsvps.invitationId, invitationId))
      .orderBy(desc(rsvps.createdAt))
      .limit(pageSize)
      .offset((rsvpPage - 1) * pageSize),
  ]);
  return Response.json({
    guestCount: guestTotalRows,
    guestPage,
    guestPageCount,
    guestbookEntryCount: guestbookTotalRows,
    guestbookPage,
    guestbookPageCount,
    rsvpCount: rsvpTotalRows,
    rsvpPage,
    rsvpPageCount,
    checkedInCount: checkInSummary.checkedInCount,
    attendeeCount: Number(checkInSummary.attendeeCount ?? 0),
    guests: guestRows.map((guest) => ({
      id: guest.id,
      name: guest.name,
      phone: guest.phone,
      token: guest.token,
      maxCompanions: guest.maxCompanions,
      archived: Boolean(guest.deletedAt),
      checkIn: guest.checkedInAt
        ? {
            attendeeCount: guest.attendeeCount ?? 1,
            checkedInAt: guest.checkedInAt.toISOString(),
          }
        : null,
    })),
    guestbookEntries: guestbookEntries.map((entry) => ({
      ...entry,
      createdAt: entry.createdAt.toISOString(),
    })),
    rsvps: rsvpRows.map((rsvp) => ({
      ...rsvp,
      confirmedAt: rsvp.confirmedAt?.toISOString() ?? null,
      createdAt: rsvp.createdAt.toISOString(),
    })),
  });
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
    return Response.json({ error: "Data tamu tidak valid." }, { status: 400 });
  }
  const parsed = guestSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data tamu tidak valid." }, { status: 400 });
  }

  const [invitation] = await db.select({ id: invitations.id }).from(invitations).where(and(
    eq(invitations.id, parsed.data.invitationId), isNull(invitations.deletedAt),
  )).limit(1);
  if (!invitation) {
    return Response.json({ error: "Undangan tidak ditemukan." }, { status: 404 });
  }

  try {
    const guest = await db.transaction(async (tx) => {
      const [created] = await tx.insert(guests).values({
        invitationId: invitation.id,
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
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "CREATE",
        entity: "GUEST",
        entityId: created.id,
        metadata: { invitationId: invitation.id },
      });
      return created;
    });
    return Response.json({ guest: { ...guest, checkIn: null } }, { status: 201 });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return Response.json({ error: "Tamu gagal dibuat karena token sudah digunakan. Coba lagi." }, { status: 409 });
    }
    console.error("Could not create guest:", error);
    return Response.json({ error: "Tamu gagal disimpan ke database." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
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
    return Response.json({ error: "Data tamu tidak valid." }, { status: 400 });
  }
  const parsed = updateGuestSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data tamu tidak valid." }, { status: 400 });
  }

  const [existing] = await db.select({ id: guests.id }).from(guests).where(and(
    eq(guests.id, parsed.data.guestId),
    eq(guests.invitationId, parsed.data.invitationId),
    isNull(guests.deletedAt),
  )).limit(1);
  if (!existing) {
    return Response.json({ error: "Tamu tidak ditemukan." }, { status: 404 });
  }

  try {
    const guest = await db.transaction(async (tx) => {
      const [updated] = await tx.update(guests).set({
          name: parsed.data.name,
          phone: parsed.data.phone || null,
          maxCompanions: parsed.data.maxCompanions,
        }).where(eq(guests.id, existing.id)).returning({
          id: guests.id,
          name: guests.name,
          phone: guests.phone,
          token: guests.token,
          maxCompanions: guests.maxCompanions,
        });
      if (!updated) throw new Error("Guest was not updated.");
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "UPDATE",
        entity: "GUEST",
        entityId: updated.id,
        metadata: { invitationId: parsed.data.invitationId },
      });
      return updated;
    });
    return Response.json({ guest });
  } catch (error) {
    console.error("Could not update guest:", error);
    return Response.json({ error: "Data tamu gagal diperbarui." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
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
    return Response.json({ error: "Data tamu tidak valid." }, { status: 400 });
  }
  const parsed = guestReferenceSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: "Data tamu tidak valid." }, { status: 400 });
  }

  const [guest] = await db.select({ id: guests.id }).from(guests).where(and(
    eq(guests.id, parsed.data.guestId),
    eq(guests.invitationId, parsed.data.invitationId),
    isNull(guests.deletedAt),
  )).limit(1);
  if (!guest) {
    return Response.json({ error: "Tamu tidak ditemukan." }, { status: 404 });
  }

  try {
    await db.transaction(async (tx) => {
      await tx.update(guests).set({ deletedAt: new Date() }).where(eq(guests.id, guest.id));
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "ARCHIVE",
        entity: "GUEST",
        entityId: guest.id,
        metadata: { invitationId: parsed.data.invitationId },
      });
    });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not archive guest:", error);
    return Response.json({ error: "Tamu gagal diarsipkan." }, { status: 500 });
  }
}
