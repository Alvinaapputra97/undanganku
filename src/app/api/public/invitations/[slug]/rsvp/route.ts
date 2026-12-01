import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { isSameOrigin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { invitations, rsvps } from "@/lib/db/schema";

const rsvpSchema = z.object({
  name: z.string().trim().min(1).max(120),
  status: z.enum(["ATTENDING", "NOT_ATTENDING"]),
  message: z.string().trim().max(1000),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Data RSVP tidak valid." }, { status: 400 });
  }
  const parsed = rsvpSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data RSVP tidak valid." }, { status: 400 });
  }

  const { slug } = await params;
  const [invitation] = await db.select({ id: invitations.id }).from(invitations).where(and(
    eq(invitations.slug, slug),
    eq(invitations.status, "PUBLISHED"),
    isNull(invitations.deletedAt),
    eq(invitations.rsvpEnabled, true),
  )).limit(1);
  if (!invitation) {
    return Response.json({ error: "Undangan tidak ditemukan atau RSVP tidak aktif." }, { status: 404 });
  }

  const [rsvp] = await db.insert(rsvps).values({
    invitationId: invitation.id,
    guestName: parsed.data.name,
    status: parsed.data.status,
    message: parsed.data.message || null,
    confirmedAt: new Date(),
  }).returning({
    id: rsvps.id,
    guestName: rsvps.guestName,
    status: rsvps.status,
    message: rsvps.message,
    confirmedAt: rsvps.confirmedAt,
  });
  if (!rsvp) throw new Error("RSVP was not created.");

  return Response.json({
    rsvp: {
      ...rsvp,
      name: rsvp.guestName,
      confirmedAt: rsvp.confirmedAt?.toISOString() ?? null,
    },
  });
}
