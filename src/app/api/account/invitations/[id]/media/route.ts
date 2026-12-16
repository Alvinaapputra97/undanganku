import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { getAccountInvitationDesignType, getAccountSession, hasActiveAccountSubscription } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { getMediaStorageConfig } from "@/lib/integration-settings";
import { db } from "@/lib/db";
import { invitationPhotos, invitations } from "@/lib/db/schema";
import {
  getWeddingGalleryPhotoCount,
  getWeddingGalleryPhotoLimit,
  hasValidInvitationPhotoCounts,
  invitationPhotoSchema,
  storedMediaUrlSchema,
} from "@/lib/invitation-media";
import { isValidMusicUrl, isValidStoredImageUrl } from "@/lib/media-storage";

const mediaSchema = z.object({
  coverPhotoUrl: storedMediaUrlSchema.nullable().optional(),
  musicUrl: storedMediaUrlSchema.nullable().optional(),
  photos: z.array(invitationPhotoSchema).max(30).optional(),
}).strict().refine((value) =>
  value.coverPhotoUrl !== undefined ||
  value.musicUrl !== undefined ||
  value.photos !== undefined,
);

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  const user = await getAccountSession();
  if (!user) return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  const { id } = await params;
  if (!(await hasActiveAccountSubscription(user.id, id))) {
    return Response.json({ error: "Masa aktif paket berakhir. Perpanjang paket untuk mengelola media." }, { status: 402 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Data media tidak valid." }, { status: 400 });
  }
  const parsed = mediaSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data media tidak valid." }, { status: 400 });
  }

  const [invitation] = await db.select({
    id: invitations.id,
    couplePhotoUrl: invitations.couplePhotoUrl,
  }).from(invitations).where(and(
    eq(invitations.id, id), eq(invitations.ownerId, user.id), isNull(invitations.deletedAt),
  )).limit(1);
  if (!invitation) return Response.json({ error: "Undangan tidak ditemukan." }, { status: 404 });

  if (parsed.data.photos) {
    const [existingPhotos, designType] = await Promise.all([
      db.select({ kind: invitationPhotos.kind })
        .from(invitationPhotos).where(eq(invitationPhotos.invitationId, invitation.id)),
      getAccountInvitationDesignType(user.id, id),
    ]);
    if (!hasValidInvitationPhotoCounts(
      parsed.data.photos,
      getWeddingGalleryPhotoLimit(designType),
      getWeddingGalleryPhotoCount(existingPhotos),
    )) {
      const limit = getWeddingGalleryPhotoLimit(designType);
      return Response.json({ error: `Paket ${designType === "PREMIUM" ? "Premium" : "Original"} maksimal ${limit} foto gabungan Wedding dan Galeri.` }, { status: 400 });
    }
  }

  const imageUrls = [
    ...(parsed.data.coverPhotoUrl ? [parsed.data.coverPhotoUrl] : []),
    ...(parsed.data.photos ?? []).map((photo) => photo.url),
  ];
  const mediaStorage = await getMediaStorageConfig();
  if (!imageUrls.every((url) => isValidStoredImageUrl(url, mediaStorage.s3.publicBaseUrl))) {
    return Response.json({ error: "Foto harus berasal dari penyimpanan media yang diizinkan." }, { status: 400 });
  }
  if (parsed.data.musicUrl) {
    if (!isValidMusicUrl(parsed.data.musicUrl)) {
      return Response.json({ error: "Tautan musik harus berasal dari penyimpanan media yang diizinkan atau menggunakan HTTP/HTTPS." }, { status: 400 });
    }
  }

  try {
    await db.transaction(async (tx) => {
      const invitationData: {
        coverPhotoUrl?: string | null;
        coverPhotoPositionY?: number;
        couplePhotoPositionY?: number;
        musicUrl?: string | null;
      } = {};
      if (parsed.data.coverPhotoUrl !== undefined) {
        invitationData.coverPhotoUrl = parsed.data.coverPhotoUrl;
        if (parsed.data.coverPhotoUrl) {
          invitationData.coverPhotoPositionY = 0;
          if (!invitation.couplePhotoUrl) invitationData.couplePhotoPositionY = 0;
        }
      }
      if (parsed.data.musicUrl !== undefined) {
        invitationData.musicUrl = parsed.data.musicUrl;
      }
      if (Object.keys(invitationData).length > 0) {
        await tx.update(invitations).set(invitationData).where(eq(invitations.id, invitation.id));
      }
      if (parsed.data.photos !== undefined) {
        await tx.delete(invitationPhotos).where(eq(invitationPhotos.invitationId, invitation.id));
        if (parsed.data.photos.length > 0) {
          await tx.insert(invitationPhotos).values(parsed.data.photos.map((photo, index) => ({
              invitationId: invitation.id,
              url: photo.url,
              kind: photo.kind,
              sortOrder: index,
            })));
        }
      }
    });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not save invitation media:", error);
    return Response.json({ error: "Media undangan gagal disimpan." }, { status: 500 });
  }
}
