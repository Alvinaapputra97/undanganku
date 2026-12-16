import { connection } from "next/server";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { getAccountSession } from "@/lib/account-auth";
import { db } from "@/lib/db";
import { invitations } from "@/lib/db/schema";

export default async function UserInvitationEditRedirect({
  params,
}: PageProps<"/user/invitations/[id]/edit">) {
  await connection();
  const user = await getAccountSession();
  if (!user) {
    const { id } = await params;
    redirect(`/login?redirectTo=${encodeURIComponent(`/user/invitations/${id}/edit`)}`);
  }
  const { id } = await params;
  const [invitation] = await db.select({ id: invitations.id }).from(invitations).where(and(
    eq(invitations.id, id),
    eq(invitations.ownerId, user.id),
    isNull(invitations.deletedAt),
  )).limit(1);
  if (!invitation) redirect("/user");
  redirect(`/akun/undangan/${encodeURIComponent(invitation.id)}`);
}
