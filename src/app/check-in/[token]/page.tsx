import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { guestCheckIns, guests, invitations } from "@/lib/db/schema";
import CheckInForm from "./check-in-form";

export const metadata = {
  title: "Check-in Tamu · Nusantara Wedding",
  robots: { index: false, follow: false },
};

async function CheckInContent({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const [guest] = await db.select({
    id: guests.id,
    name: guests.name,
    maxCompanions: guests.maxCompanions,
    invitationTitle: invitations.title,
    attendeeCount: guestCheckIns.attendeeCount,
    checkedInAt: guestCheckIns.checkedInAt,
  }).from(guests)
    .innerJoin(invitations, eq(guests.invitationId, invitations.id))
    .leftJoin(guestCheckIns, eq(guestCheckIns.guestId, guests.id))
    .where(and(
      eq(guests.token, token),
      isNull(guests.deletedAt),
      isNull(invitations.deletedAt),
      eq(invitations.status, "PUBLISHED"),
    ))
    .limit(1);
  if (!guest) notFound();

  return (
    <CheckInForm
      token={token}
      guestName={guest.name}
      invitationTitle={guest.invitationTitle}
      maxAttendees={guest.maxCompanions + 1}
      initialCheckIn={guest.checkedInAt ? {
        attendeeCount: guest.attendeeCount ?? 1,
        checkedInAt: guest.checkedInAt.toISOString(),
      } : null}
    />
  );
}

export default function CheckInPage({ params }: PageProps<"/check-in/[token]">) {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#f8f4ec] text-sm text-[#756e63]">Menyiapkan buku tamu...</main>}>
      <CheckInContent params={params} />
    </Suspense>
  );
}
