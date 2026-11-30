import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getAccountSession } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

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
  const invitation = await prisma.invitation.findFirst({
    where: { id, ownerId: user.id, deletedAt: null },
    select: { id: true },
  });
  if (!invitation) return Response.json({ error: "Undangan tidak ditemukan." }, { status: 404 });

  const guests = await prisma.guest.findMany({
    where: { invitationId: id, deletedAt: null },
    include: { checkIn: true },
    orderBy: [{ checkIn: { checkedInAt: "desc" } }, { name: "asc" }],
  });
  return Response.json({
    guests: guests.map((guest) => ({
      id: guest.id,
      name: guest.name,
      phone: guest.phone,
      token: guest.token,
      maxCompanions: guest.maxCompanions,
      checkIn: guest.checkIn
        ? { attendeeCount: guest.checkIn.attendeeCount, checkedInAt: guest.checkIn.checkedInAt.toISOString() }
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
  const { id } = await params;

  try {
    const guest = await prisma.$transaction(async (tx) => {
      const invitation = await tx.invitation.findFirst({
        where: { id, ownerId: user.id, deletedAt: null },
        select: { id: true },
      });
      if (!invitation) throw new Error("INVITATION_NOT_FOUND");

      const subscription = await tx.subscription.findFirst({
        where: { userId: user.id, isActive: true, endsAt: { gt: new Date() } },
        include: { plan: { select: { guestLimit: true } } },
        orderBy: { endsAt: "desc" },
      });
      if (!subscription) throw new Error("ACTIVE_PLAN_REQUIRED");

      const guestCount = await tx.guest.count({
        where: { invitationId: id, deletedAt: null },
      });
      if (guestCount >= subscription.plan.guestLimit) throw new Error("GUEST_LIMIT_REACHED");

      return tx.guest.create({
        data: {
          invitationId: id,
          name: parsed.data.name,
          phone: parsed.data.phone || null,
          maxCompanions: parsed.data.maxCompanions,
          token: randomBytes(32).toString("base64url"),
        },
        select: { id: true, name: true, phone: true, token: true, maxCompanions: true },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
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
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return Response.json({ error: "Data tamu berubah bersamaan. Muat ulang lalu coba lagi." }, { status: 409 });
    }
    console.error("Could not create account guest:", error);
    return Response.json({ error: "Tamu gagal disimpan." }, { status: 500 });
  }
}
