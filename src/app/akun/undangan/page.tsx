import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getAccountSession, hasActiveAccountSubscription, hasExpiredAccountSubscription } from "@/lib/account-auth";
import { db } from "@/lib/db";
import { invitations } from "@/lib/db/schema";

async function InvitationListRedirect(): Promise<never> {
  await connection();
  const user = await getAccountSession();
  if (!user) redirect("/login");
  if (!(await hasActiveAccountSubscription(user.id))) {
    redirect(await hasExpiredAccountSubscription(user.id) ? "/akun/langganan-berakhir" : "/akun");
  }

  const userInvitations = await db.query.invitations.findMany({
    where: and(eq(invitations.ownerId, user.id), isNull(invitations.deletedAt)),
    columns: { id: true },
    orderBy: [desc(invitations.updatedAt)],
    limit: 2,
  });
  if (userInvitations.length === 1) redirect(`/akun/undangan/${userInvitations[0].id}`);
  redirect("/akun");
}

export default function InvitationsPage() {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#f8f4ec] text-sm text-[#756e63]">Memuat undangan...</main>}>
      <InvitationListRedirect />
    </Suspense>
  );
}
