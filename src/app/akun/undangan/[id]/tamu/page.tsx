import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { and, asc, count, desc, eq, gt, isNull } from "drizzle-orm";
import GuestManager from "./guest-manager";
import { getAccountSession, hasActiveAccountSubscription, hasExpiredAccountSubscription } from "@/lib/account-auth";
import AccountNavigation from "@/components/account-navigation";
import { db } from "@/lib/db";
import { guestCheckIns, guests as guestTable, invitationGuestbookEntries, invitations, rsvps, subscriptions } from "@/lib/db/schema";

const pageSize = 20;

type SearchParams = {
  guestPage?: string | string[];
  guestbookPage?: string | string[];
  rsvpPage?: string | string[];
  tab?: string | string[];
};

function requestedPage(value: string | string[] | undefined) {
  const parsed = Number.parseInt(Array.isArray(value) ? value[0] ?? "" : value ?? "", 10);
  return Number.isFinite(parsed) ? Math.max(1, parsed) : 1;
}

async function GuestContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  await connection();
  const user = await getAccountSession();
  if (!user) redirect("/login");
  const { id } = await params;
  const invitation = await db.query.invitations.findFirst({
    where: and(eq(invitations.id, id), eq(invitations.ownerId, user.id), isNull(invitations.deletedAt)),
    columns: { id: true, slug: true, title: true, status: true, rsvpEnabled: true },
  });
  if (!invitation) redirect("/user");
  if (!(await hasActiveAccountSubscription(user.id, id))) {
    redirect(await hasExpiredAccountSubscription(user.id) ? "/akun/langganan-berakhir" : "/user");
  }
  const query = await searchParams;
  const requestedGuestPage = requestedPage(query.guestPage);
  const requestedGuestbookPage = requestedPage(query.guestbookPage);
  const activeTab = query.tab === "guestbook" || query.tab === "invitation" ? query.tab : "rsvp";
  const subscription = await db.query.subscriptions.findFirst({
    where: and(
      eq(subscriptions.userId, user.id),
      eq(subscriptions.invitationId, id),
      eq(subscriptions.isActive, true),
      gt(subscriptions.endsAt, new Date()),
    ),
    with: { plan: { columns: { guestLimit: true } } },
  });
  const activeSubscription = subscription ?? await db.query.subscriptions.findFirst({
    where: and(
      eq(subscriptions.userId, user.id),
      eq(subscriptions.isActive, true),
      gt(subscriptions.endsAt, new Date()),
    ),
    with: { plan: { columns: { guestLimit: true } } },
    orderBy: [desc(subscriptions.endsAt)],
  });

  const [guestTotalRows, guestbookTotalRows, rsvpTotalRows] = await Promise.all([
    db.select({ value: count() }).from(guestTable).where(and(
      eq(guestTable.invitationId, id), isNull(guestTable.deletedAt),
    )).then(([row]) => row.value),
    db.select({ value: count() }).from(invitationGuestbookEntries)
      .where(eq(invitationGuestbookEntries.invitationId, id))
      .then(([row]) => row.value),
    db.select({ value: count() }).from(rsvps).where(eq(rsvps.invitationId, id))
      .then(([row]) => row.value),
  ]);
  const guestPageCount = Math.max(1, Math.ceil(guestTotalRows / pageSize));
  const guestbookPageCount = Math.max(1, Math.ceil(guestbookTotalRows / pageSize));
  const rsvpPageCount = Math.max(1, Math.ceil(rsvpTotalRows / pageSize));
  const guestPage = Math.min(requestedGuestPage, guestPageCount);
  const guestbookPage = Math.min(requestedGuestbookPage, guestbookPageCount);
  const rsvpPage = Math.min(requestedPage(query.rsvpPage), rsvpPageCount);
  const [guestRows, guestbookEntries, rsvpRows] = await Promise.all([
    db.select({
      id: guestTable.id,
      name: guestTable.name,
      phone: guestTable.phone,
      token: guestTable.token,
      maxCompanions: guestTable.maxCompanions,
      attendeeCount: guestCheckIns.attendeeCount,
      checkedInAt: guestCheckIns.checkedInAt,
    }).from(guestTable)
      .leftJoin(guestCheckIns, eq(guestCheckIns.guestId, guestTable.id))
      .where(and(eq(guestTable.invitationId, id), isNull(guestTable.deletedAt)))
      .orderBy(asc(guestTable.name))
      .limit(pageSize)
      .offset((guestPage - 1) * pageSize),
    db.query.invitationGuestbookEntries.findMany({
      where: eq(invitationGuestbookEntries.invitationId, id),
      columns: { id: true, name: true, address: true, createdAt: true },
      orderBy: [desc(invitationGuestbookEntries.createdAt)],
      limit: pageSize,
      offset: (guestbookPage - 1) * pageSize,
    }),
    db.select({
      id: rsvps.id,
      guestName: rsvps.guestName,
      status: rsvps.status,
      message: rsvps.message,
      confirmedAt: rsvps.confirmedAt,
      createdAt: rsvps.createdAt,
    }).from(rsvps)
      .where(eq(rsvps.invitationId, id))
      .orderBy(desc(rsvps.createdAt))
      .limit(pageSize)
      .offset((rsvpPage - 1) * pageSize),
  ]);

  return (
    <>
      <nav className="sticky top-0 z-50 border-b border-[#dfd5c4] bg-white/95 px-4 py-3 backdrop-blur sm:px-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <Link href="/user" className="shrink-0 text-sm font-medium text-[#514940] hover:text-[#9b4e3f]">← Kembali ke dashboard · {invitation.title}</Link>
          <AccountNavigation current="guests" invitationId={invitation.id} />
        </div>
      </nav>
      <GuestManager
        key={`${invitation.id}:${guestTotalRows}:${guestbookTotalRows}:${rsvpTotalRows}:${guestPage}:${guestbookPage}:${rsvpPage}:${activeTab}`}
        invitationId={invitation.id}
        slug={invitation.slug}
        invitationTitle={invitation.title}
        isPublished={invitation.status === "PUBLISHED"}
        rsvpEnabled={invitation.rsvpEnabled}
        guestLimit={activeSubscription?.plan.guestLimit ?? 0}
        hasActivePlan={Boolean(activeSubscription)}
        initialGuestCount={guestTotalRows}
        guestPage={guestPage}
        guestPageCount={guestPageCount}
        initialActiveTab={activeTab}
        initialGuests={guestRows.map((guest) => ({
          id: guest.id,
          name: guest.name,
          phone: guest.phone,
          token: guest.token,
          maxCompanions: guest.maxCompanions,
          checkIn: guest.checkedInAt ? {
            attendeeCount: guest.attendeeCount ?? 1,
            checkedInAt: guest.checkedInAt.toISOString(),
          } : null,
        }))}
        guestbookPage={guestbookPage}
        guestbookPageCount={guestbookPageCount}
        guestbookEntryCount={guestbookTotalRows}
        guestbookEntries={guestbookEntries.map((entry) => ({
          ...entry,
          createdAt: entry.createdAt.toISOString(),
        }))}
        initialRsvps={rsvpRows.map((rsvp) => ({
          ...rsvp,
          confirmedAt: rsvp.confirmedAt?.toISOString() ?? null,
          createdAt: rsvp.createdAt.toISOString(),
        }))}
        rsvpPage={rsvpPage}
        rsvpPageCount={rsvpPageCount}
        rsvpCount={rsvpTotalRows}
      />
    </>
  );
}

export default function InvitationGuestsPage({ params, searchParams }: PageProps<"/akun/undangan/[id]/tamu">) {
  return <main className="min-h-screen bg-[#f8f4ec]"><Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat daftar tamu...</p>}><GuestContent params={params} searchParams={searchParams} /></Suspense></main>;
}
