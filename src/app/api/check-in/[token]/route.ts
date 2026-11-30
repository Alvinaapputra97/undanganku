import { Prisma } from "@prisma/client";
import { z } from "zod";
import { isSameOrigin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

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

  const guest = await prisma.guest.findFirst({
    where: { token, deletedAt: null, invitation: { deletedAt: null, status: "PUBLISHED" } },
    select: { id: true, maxCompanions: true },
  });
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
    const checkIn = await prisma.guestCheckIn.create({
      data: { guestId: guest.id, attendeeCount: parsed.data.attendeeCount },
      select: { attendeeCount: true, checkedInAt: true },
    });
    return Response.json(
      { checkedIn: true, attendeeCount: checkIn.attendeeCount, checkedInAt: checkIn.checkedInAt },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = await prisma.guestCheckIn.findUnique({
        where: { guestId: guest.id },
        select: { attendeeCount: true, checkedInAt: true },
      });
      return Response.json(
        {
          checkedIn: true,
          alreadyCheckedIn: true,
          attendeeCount: existing?.attendeeCount,
          checkedInAt: existing?.checkedInAt,
        },
        { status: 200 },
      );
    }
    console.error("Could not record guest check-in:", error);
    return Response.json({ error: "Kehadiran gagal dicatat. Silakan coba kembali." }, { status: 500 });
  }
}
