import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import GuestManager from "./guest-manager";
import { getAccountSession } from "@/lib/account-auth";
import { prisma } from "@/lib/prisma";

async function GuestContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const user = await getAccountSession();
  if (!user) redirect("/login");
  const { id } = await params;
  const [invitation, subscription] = await Promise.all([
    prisma.invitation.findFirst({
      where: { id, ownerId: user.id, deletedAt: null },
        select: { id: true, slug: true, title: true, status: true },
    }),
    prisma.subscription.findFirst({
      where: { userId: user.id, isActive: true, endsAt: { gt: new Date() } },
      include: { plan: { select: { guestLimit: true } } },
      orderBy: { endsAt: "desc" },
    }),
  ]);
  if (!invitation) notFound();

  const guests = await prisma.guest.findMany({
    where: { invitationId: id, deletedAt: null },
    include: { checkIn: true },
    orderBy: { name: "asc" },
  });

  return (
    <>
      <nav className="border-b border-[#dfd5c4] bg-white/80 px-5 py-4">
        <Link href="/akun" className="text-sm font-medium text-[#514940] hover:text-[#9b4e3f]">← Kembali ke akun · {invitation.title}</Link>
      </nav>
      <GuestManager
        invitationId={invitation.id}
        slug={invitation.slug}
        isPublished={invitation.status === "PUBLISHED"}
        guestLimit={subscription?.plan.guestLimit ?? 0}
        hasActivePlan={Boolean(subscription)}
        initialGuests={guests.map((guest) => ({
          id: guest.id,
          name: guest.name,
          phone: guest.phone,
          token: guest.token,
          maxCompanions: guest.maxCompanions,
          checkIn: guest.checkIn ? {
            attendeeCount: guest.checkIn.attendeeCount,
            checkedInAt: guest.checkIn.checkedInAt.toISOString(),
          } : null,
        }))}
      />
    </>
  );
}

export default function InvitationGuestsPage({ params }: PageProps<"/akun/undangan/[id]/tamu">) {
  return <main className="min-h-screen bg-[#f8f4ec]"><Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat daftar tamu...</p>}><GuestContent params={params} /></Suspense></main>;
}
