import "server-only";

import { and, eq, isNull } from "drizzle-orm";
import { getAccountSession, hasActiveAccountSubscription } from "@/lib/account-auth";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { invitations } from "@/lib/db/schema";
import { MediaStorageError } from "@/lib/media-storage";

export async function authorizeInvitationMediaUpload(
  request: Request,
  invitationId: string,
  requireSameOrigin = true,
) {
  if (requireSameOrigin && !isSameOrigin(request)) {
    throw new MediaStorageError("Permintaan tidak valid.", 403);
  }
  const user = await getAccountSession();
  if (!user) throw new MediaStorageError("Silakan login terlebih dahulu.", 401);
  if (!(await hasActiveAccountSubscription(user.id))) {
    throw new MediaStorageError(
      "Masa aktif paket berakhir. Perpanjang paket untuk mengelola media.",
      402,
    );
  }

  const [invitation] = await db.select({ id: invitations.id }).from(invitations)
    .where(and(
      eq(invitations.id, invitationId),
      eq(invitations.ownerId, user.id),
      isNull(invitations.deletedAt),
    ))
    .limit(1);
  if (!invitation) throw new MediaStorageError("Undangan tidak ditemukan.", 404);
}

export async function authorizeAdminMediaUpload(request: Request, requireSameOrigin = true) {
  if (requireSameOrigin && !isSameOrigin(request)) {
    throw new MediaStorageError("Permintaan tidak valid.", 403);
  }
  if (!(await getAdminSession())) {
    throw new MediaStorageError("Silakan login sebagai admin.", 401);
  }
}
