import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const guestSchema = z.object({
  invitationId: z.string().min(1).max(64),
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).optional().default(""),
  maxCompanions: z.coerce.number().int().min(0).max(20),
});

export async function GET(request: Request) {
  const admin = await getAdminSession();
  if (!admin) {
    return Response.json({ error: "Silakan login sebagai admin." }, { status: 401 });
  }

  const url = new URL(request.url);
  const invitationId = url.searchParams.get("invitationId");
  if (!invitationId) {
    return Response.json({ error: "Undangan harus dipilih." }, { status: 400 });
  }

  const guests = await prisma.guest.findMany({
    where: { invitationId, deletedAt: null },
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
        ? {
            attendeeCount: guest.checkIn.attendeeCount,
            checkedInAt: guest.checkIn.checkedInAt.toISOString(),
          }
        : null,
    })),
  });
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
    return Response.json({ error: "Data tamu tidak valid." }, { status: 400 });
  }
  const parsed = guestSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data tamu tidak valid." }, { status: 400 });
  }

  const invitation = await prisma.invitation.findFirst({
    where: { id: parsed.data.invitationId, deletedAt: null },
    select: { id: true },
  });
  if (!invitation) {
    return Response.json({ error: "Undangan tidak ditemukan." }, { status: 404 });
  }

  try {
    const guest = await prisma.guest.create({
      data: {
        invitationId: invitation.id,
        name: parsed.data.name,
        phone: parsed.data.phone || null,
        maxCompanions: parsed.data.maxCompanions,
        token: randomBytes(32).toString("base64url"),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        token: true,
        maxCompanions: true,
      },
    });
    return Response.json({ guest: { ...guest, checkIn: null } }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return Response.json({ error: "Tamu gagal dibuat karena token sudah digunakan. Coba lagi." }, { status: 409 });
    }
    console.error("Could not create guest:", error);
    return Response.json({ error: "Tamu gagal disimpan ke database." }, { status: 500 });
  }
}
