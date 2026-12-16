import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { and, asc, count, desc, eq, isNull, sum } from "drizzle-orm";
import AdminNav from "../admin-nav";
import GuestbookManager from "./guestbook-manager";
import { getAdminSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { guestCheckIns, guests, invitationGuestbookEntries, invitations, rsvps } from "@/lib/db/schema";

const pageSize = 20;

type SearchParams = {
  invitationId?: string | string[];
  guestPage?: string | string[];
  guestbookPage?: string | string[];
  rsvpPage?: string | string[];
  tab?: string | string[];
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function requestedPage(value: string | undefined) {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? Math.max(1, parsed) : 1;
}

async function GuestbookAdminContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await connection();
  const admin = await getAdminSession();
  if (!admin) redirect("/admin/login");

  const params = await searchParams;
  const invitationRows = await db.query.invitations.findMany({
    where: isNull(invitations.deletedAt),
    columns: { id: true, title: true, slug: true, status: true, rsvpEnabled: true },
    with: { owner: { columns: { name: true, email: true } } },
    orderBy: [desc(invitations.createdAt)],
  });
  const requestedInvitationId = firstParam(params.invitationId);
  const selectedInvitationId = invitationRows.some((invitation) => invitation.id === requestedInvitationId)
    ? requestedInvitationId ?? ""
    : invitationRows[0]?.id ?? "";

  const [guestTotalRows, guestbookTotalRows, rsvpTotalRows, checkInSummary] = selectedInvitationId
    ? await Promise.all([
        db.select({ value: count() }).from(guests)
          .where(eq(guests.invitationId, selectedInvitationId))
          .then(([row]) => row.value),
        db.select({ value: count() }).from(invitationGuestbookEntries)
          .where(eq(invitationGuestbookEntries.invitationId, selectedInvitationId))
          .then(([row]) => row.value),
        db.select({ value: count() }).from(rsvps).where(eq(rsvps.invitationId, selectedInvitationId))
          .then(([row]) => row.value),
        db.select({
          checkedInCount: count(guestCheckIns.guestId),
          attendeeCount: sum(guestCheckIns.attendeeCount),
        }).from(guestCheckIns)
          .innerJoin(guests, eq(guestCheckIns.guestId, guests.id))
          .where(and(eq(guests.invitationId, selectedInvitationId), isNull(guests.deletedAt)))
          .then(([row]) => row),
      ])
    : [0, 0, 0, { checkedInCount: 0, attendeeCount: null }];

  const guestPageCount = Math.max(1, Math.ceil(guestTotalRows / pageSize));
  const guestbookPageCount = Math.max(1, Math.ceil(guestbookTotalRows / pageSize));
  const rsvpPageCount = Math.max(1, Math.ceil(rsvpTotalRows / pageSize));
  const guestPage = Math.min(requestedPage(firstParam(params.guestPage)), guestPageCount);
  const guestbookPage = Math.min(requestedPage(firstParam(params.guestbookPage)), guestbookPageCount);
  const rsvpPage = Math.min(requestedPage(firstParam(params.rsvpPage)), rsvpPageCount);
  const [guestRows, guestbookEntries, rsvpRows] = selectedInvitationId
    ? await Promise.all([
        db.select({
          id: guests.id,
          name: guests.name,
          phone: guests.phone,
          token: guests.token,
          maxCompanions: guests.maxCompanions,
          deletedAt: guests.deletedAt,
          attendeeCount: guestCheckIns.attendeeCount,
          checkedInAt: guestCheckIns.checkedInAt,
        }).from(guests)
          .leftJoin(guestCheckIns, eq(guestCheckIns.guestId, guests.id))
          .where(eq(guests.invitationId, selectedInvitationId))
          .orderBy(desc(guestCheckIns.checkedInAt), asc(guests.name))
          .limit(pageSize)
          .offset((guestPage - 1) * pageSize),
        db.select({
          id: invitationGuestbookEntries.id,
          name: invitationGuestbookEntries.name,
          address: invitationGuestbookEntries.address,
          createdAt: invitationGuestbookEntries.createdAt,
        }).from(invitationGuestbookEntries)
          .where(eq(invitationGuestbookEntries.invitationId, selectedInvitationId))
          .orderBy(desc(invitationGuestbookEntries.createdAt))
          .limit(pageSize)
          .offset((guestbookPage - 1) * pageSize),
        db.select({
          id: rsvps.id,
          guestName: rsvps.guestName,
          status: rsvps.status,
          message: rsvps.message,
          confirmedAt: rsvps.confirmedAt,
          createdAt: rsvps.createdAt,
        }).from(rsvps)
          .where(eq(rsvps.invitationId, selectedInvitationId))
          .orderBy(desc(rsvps.createdAt))
          .limit(pageSize)
          .offset((rsvpPage - 1) * pageSize),
      ])
    : [[], [], []];
  const requestedTab = firstParam(params.tab);
  const initialActiveTab = requestedTab === "entries" || requestedTab === "guests" ? requestedTab : "rsvps";

  return (
    <>
      <AdminNav />
      <GuestbookManager
        initialInvitations={invitationRows}
        initialInvitationId={selectedInvitationId}
        initialGuests={guestRows.map((guest) => ({
          id: guest.id,
          name: guest.name,
          phone: guest.phone,
          token: guest.token,
          maxCompanions: guest.maxCompanions,
          archived: Boolean(guest.deletedAt),
          checkIn: guest.checkedInAt ? {
            attendeeCount: guest.attendeeCount ?? 1,
            checkedInAt: guest.checkedInAt.toISOString(),
          } : null,
        }))}
        initialGuestCount={guestTotalRows}
        initialGuestPage={guestPage}
        initialGuestPageCount={guestPageCount}
        initialCheckedInCount={checkInSummary.checkedInCount}
        initialAttendeeCount={Number(checkInSummary.attendeeCount ?? 0)}
        initialGuestbookEntries={guestbookEntries.map((entry) => ({
          ...entry,
          createdAt: entry.createdAt.toISOString(),
        }))}
        initialGuestbookEntryCount={guestbookTotalRows}
        initialGuestbookPage={guestbookPage}
        initialGuestbookPageCount={guestbookPageCount}
        initialRsvps={rsvpRows.map((rsvp) => ({
          ...rsvp,
          confirmedAt: rsvp.confirmedAt?.toISOString() ?? null,
          createdAt: rsvp.createdAt.toISOString(),
        }))}
        initialRsvpCount={rsvpTotalRows}
        initialRsvpPage={rsvpPage}
        initialRsvpPageCount={rsvpPageCount}
        initialActiveTab={initialActiveTab}
      />
    </>
  );
}

export default function AdminGuestbookPage({ searchParams }: PageProps<"/admin/guestbook">) {
  return (
    <main className="min-h-screen bg-[#f8f4ec]">
      <Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat buku tamu...</p>}>
        <GuestbookAdminContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
