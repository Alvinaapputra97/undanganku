import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import CheckInForm from "./check-in-form";

export const metadata = {
  title: "Check-in Tamu · Nusantara Wedding",
  robots: { index: false, follow: false },
};

async function CheckInContent({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const guest = await prisma.guest.findFirst({
    where: { token, deletedAt: null, invitation: { deletedAt: null, status: "PUBLISHED" } },
    include: {
      invitation: { select: { title: true } },
      checkIn: { select: { attendeeCount: true, checkedInAt: true } },
    },
  });
  if (!guest) notFound();

  return (
    <CheckInForm
      token={token}
      guestName={guest.name}
      invitationTitle={guest.invitation.title}
      maxAttendees={guest.maxCompanions + 1}
      initialCheckIn={guest.checkIn ? {
        attendeeCount: guest.checkIn.attendeeCount,
        checkedInAt: guest.checkIn.checkedInAt.toISOString(),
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
