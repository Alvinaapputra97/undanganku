import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { isSameOrigin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { guestCheckIns, guests, invitations } from "@/lib/db/schema";

const checkInSchema = z.object({
  attendeeCount: z.coerce.number().int().min(1).max(21),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }

  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    return Response.json({ error: "Tautan check-in tidak valid." }, { status: 404 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Data kehadiran tidak valid." }, { status: 400 });
  }
  const parsed = checkInSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: "Jumlah tamu yang hadir tidak valid." }, { status: 400 });
  }

  const [guest] = await db.select({ id: guests.id, maxCompanions: guests.maxCompanions }).from(guests)
    .innerJoin(invitations, eq(guests.invitationId, invitations.id))
    .where(and(
      eq(guests.token, token),
      isNull(guests.deletedAt),
      isNull(invitations.deletedAt),
      eq(invitations.status, "PUBLISHED"),
    ))
    .limit(1);
  if (!guest) {
    return Response.json({ error: "Tautan check-in tidak ditemukan." }, { status: 404 });
  }
  if (parsed.data.attendeeCount > guest.maxCompanions + 1) {
    return Response.json(
      { error: `Jumlah kehadiran maksimal ${guest.maxCompanions + 1} orang.` },
      { status: 400 },
    );
  }

  try {
    const [checkIn] = await db.insert(guestCheckIns).values({
      guestId: guest.id,
      attendeeCount: parsed.data.attendeeCount,
    }).onConflictDoNothing({ target: guestCheckIns.guestId })
      .returning({ attendeeCount: guestCheckIns.attendeeCount, checkedInAt: guestCheckIns.checkedInAt });
    if (checkIn) {
      return Response.json(
        { checkedIn: true, attendeeCount: checkIn.attendeeCount, checkedInAt: checkIn.checkedInAt },
        { status: 201 },
      );
    }
    const [existing] = await db.select({
      attendeeCount: guestCheckIns.attendeeCount,
      checkedInAt: guestCheckIns.checkedInAt,
    }).from(guestCheckIns).where(eq(guestCheckIns.guestId, guest.id)).limit(1);
    if (!existing) throw new Error("Check-in insert conflicted but no record exists.");
    return Response.json({ checkedIn: true, alreadyCheckedIn: true, ...existing }, { status: 200 });
  } catch (error) {
    console.error("Could not record guest check-in:", error);
    return Response.json({ error: "Kehadiran gagal dicatat. Silakan coba kembali." }, { status: 500 });
  }
}
