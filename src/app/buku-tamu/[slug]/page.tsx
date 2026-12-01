import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { invitations } from "@/lib/db/schema";
import GuestbookForm from "./guestbook-form";

export const metadata = {
  title: "Buku Tamu Undangan",
  robots: { index: false, follow: false },
};

async function GuestbookPageContent({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  const [invitation] = await db.select({ slug: invitations.slug, title: invitations.title })
    .from(invitations)
    .where(and(
      eq(invitations.slug, slug),
      eq(invitations.status, "PUBLISHED"),
      isNull(invitations.deletedAt),
    ))
    .limit(1);
  if (!invitation) notFound();

  return <GuestbookForm slug={invitation.slug} title={invitation.title} />;
}

export default function InvitationGuestbookPage({ params }: PageProps<"/buku-tamu/[slug]">) {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#f8f4ec] text-sm text-[#756e63]">Memuat buku tamu...</main>}>
      <GuestbookPageContent params={params} />
    </Suspense>
  );
}
