import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { and, asc, desc, eq, gt, isNull } from "drizzle-orm";
import GuestManager from "./guest-manager";
import { getAccountSession, hasActiveAccountSubscription, hasExpiredAccountSubscription } from "@/lib/account-auth";
import { db } from "@/lib/db";
import { guests as guestTable, invitationGuestbookEntries, invitations, subscriptions } from "@/lib/db/schema";

async function GuestContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const user = await getAccountSession();
  if (!user) redirect("/login");
  if (!(await hasActiveAccountSubscription(user.id))) {
    redirect(await hasExpiredAccountSubscription(user.id) ? "/akun/langganan-berakhir" : "/akun");
  }
  const { id } = await params;
  const [invitation, subscription] = await Promise.all([
    db.query.invitations.findFirst({
      where: and(eq(invitations.id, id), eq(invitations.ownerId, user.id), isNull(invitations.deletedAt)),
      columns: { id: true, slug: true, title: true, status: true },
    }),
    db.query.subscriptions.findFirst({
      where: and(eq(subscriptions.userId, user.id), eq(subscriptions.isActive, true), gt(subscriptions.endsAt, new Date())),
      with: { plan: { columns: { guestLimit: true } } },
      orderBy: [desc(subscriptions.endsAt)],
    }),
  ]);
  if (!invitation) notFound();

  const [guestRows, guestbookEntries] = await Promise.all([
    db.query.guests.findMany({
      where: and(eq(guestTable.invitationId, id), isNull(guestTable.deletedAt)),
      with: { checkIn: true },
      orderBy: [asc(guestTable.name)],
    }),
    db.query.invitationGuestbookEntries.findMany({
      where: eq(invitationGuestbookEntries.invitationId, id),
      columns: { id: true, name: true, address: true, createdAt: true },
      orderBy: [desc(invitationGuestbookEntries.createdAt)],
      limit: 100,
    }),
  ]);

  return (
    <>
      <nav className="sticky top-0 z-50 border-b border-[#dfd5c4] bg-white/95 px-5 py-4 backdrop-blur">
        <Link href="/akun" className="text-sm font-medium text-[#514940] hover:text-[#9b4e3f]">← Kembali ke akun · {invitation.title}</Link>
      </nav>
      <GuestManager
        invitationId={invitation.id}
        slug={invitation.slug}
        invitationTitle={invitation.title}
        isPublished={invitation.status === "PUBLISHED"}
        guestLimit={subscription?.plan.guestLimit ?? 0}
        hasActivePlan={Boolean(subscription)}
        initialGuests={guestRows.map((guest) => ({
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
        guestbookEntries={guestbookEntries.map((entry) => ({
          ...entry,
          createdAt: entry.createdAt.toISOString(),
        }))}
      />
    </>
  );
}

export default function InvitationGuestsPage({ params }: PageProps<"/akun/undangan/[id]/tamu">) {
  return <main className="min-h-screen bg-[#f8f4ec]"><Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat daftar tamu...</p>}><GuestContent params={params} /></Suspense></main>;
}
