import "server-only";

import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { invitationThemes, invitations, subscriptionPlans, subscriptions } from "@/lib/db/schema";

export async function getCustomerInvitations(userId: string) {
  const rows = await db.select({
      id: invitations.id,
      title: invitations.title,
      slug: invitations.slug,
      status: invitations.status,
      createdAt: invitations.createdAt,
      themeSlug: invitationThemes.slug,
      planName: subscriptionPlans.name,
      planEndsAt: subscriptions.endsAt,
      planIsActive: subscriptions.isActive,
    })
      .from(invitations)
      .leftJoin(subscriptions, eq(subscriptions.invitationId, invitations.id))
      .leftJoin(subscriptionPlans, eq(subscriptionPlans.id, subscriptions.planId))
      .leftJoin(invitationThemes, eq(invitationThemes.id, invitations.themeId))
      .where(and(eq(invitations.ownerId, userId), isNull(invitations.deletedAt)))
      .orderBy(desc(invitations.createdAt));
  const now = new Date();

  return rows.map((invitation) => {
    const expired = invitation.planIsActive === false ||
      (invitation.planEndsAt !== null && invitation.planEndsAt <= now);
    return {
      ...invitation,
      planName: invitation.planName ?? "Paket belum tertaut",
      statusLabel: expired ? "kedaluwarsa" as const : invitation.status === "PUBLISHED" ? "aktif" as const : "draft" as const,
      isPublished: invitation.status === "PUBLISHED",
      canEdit: !expired,
    };
  });
}
