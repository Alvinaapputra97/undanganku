import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { getAccountInvitationDesignType, getAccountSession, hasActiveAccountSubscription } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { getMediaStorageConfig } from "@/lib/integration-settings";
import {
  getWeddingGalleryPhotoCount,
  getWeddingGalleryPhotoLimit,
  hasValidInvitationPhotoCounts,
  invitationPhotoSchema,
  storedMediaUrlSchema,
} from "@/lib/invitation-media";
import { isValidMusicUrl, isValidStoredImageUrl } from "@/lib/media-storage";
import { adatKeys } from "@/lib/adat-content";
import { db } from "@/lib/db";
import {
  invitationEvents,
  invitationPhotos,
  invitations,
  invitationStories,
  invitationThemes,
  weddingGifts,
} from "@/lib/db/schema";

const eventSchema = z.object({
  name: z.string().trim().min(1).max(80),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime().nullable(),
  venueName: z.string().trim().max(160),
  address: z.string().trim().max(500),
  mapsUrl: z.string().url().max(2048).or(z.literal("")),
});

const storySchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1500),
  date: z.string().datetime().nullable(),
});

const giftSchema = z.object({
  bankName: z.string().trim().max(80),
  accountName: z.string().trim().max(120),
  accountNumber: z.string().trim().max(80),
});

const instagramIdSchema = z.string().trim()
  .transform((value) => value.replace(/^@/, ""))
  .refine((value) => value.length <= 30 && /^[A-Za-z0-9._]*$/.test(value), {
    message: "ID Instagram maksimal 30 karakter dan hanya boleh berisi huruf, angka, titik, atau garis bawah.",
  })
  .default("");

const adatRiteSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1500),
}).strict();

const invitationSchema = z.object({
  title: z.string().trim().min(2).max(120),
  themeId: z.string().min(1).max(64),
  brideName: z.string().trim().max(120),
  brideFather: z.string().trim().max(120),
  brideMother: z.string().trim().max(120),
  brideInstagramId: instagramIdSchema,
  groomName: z.string().trim().max(120),
  groomFather: z.string().trim().max(120),
  groomMother: z.string().trim().max(120),
  groomInstagramId: instagramIdSchema,
  coverPhotoPositionX: z.number().int().min(0).max(100).default(50),
  coverPhotoPositionY: z.number().int().min(0).max(100).default(50),
  description: z.string().trim().max(2000),
  openingMessage: z.string().trim().max(2000),
  loveStory: z.string().trim().max(5000),
  coverPhotoUrl: storedMediaUrlSchema.nullable(),
  couplePhotoPositionX: z.number().int().min(0).max(100).default(50),
  couplePhotoPositionY: z.number().int().min(0).max(100).default(50),
  musicUrl: storedMediaUrlSchema.nullable(),
  photos: z.array(invitationPhotoSchema).max(30),
  events: z.array(eventSchema).max(4),
  stories: z.array(storySchema).max(20),
  gifts: z.array(giftSchema).max(10),
  rsvpEnabled: z.boolean(),
  wishesEnabled: z.boolean(),
  adatKey: z.enum(adatKeys).nullable(),
  adatRitesEnabled: z.boolean(),
  adatRites: z.array(adatRiteSchema).max(20),
}).refine((value) => !value.adatRitesEnabled || value.adatRites.length > 0, {
  message: "Tambahkan setidaknya satu tahapan adat atau nonaktifkan rangkaian adat.",
  path: ["adatRites"],
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getAccountSession();
  if (!user) return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  const { id } = await params;
  if (!(await hasActiveAccountSubscription(user.id, id))) {
    return Response.json({ error: "Masa aktif paket berakhir. Perpanjang paket untuk mengelola undangan." }, { status: 402 });
  }
  const invitation = await db.query.invitations.findFirst({
    where: and(eq(invitations.id, id), eq(invitations.ownerId, user.id), isNull(invitations.deletedAt)),
    with: {
      events: { orderBy: (event, { asc }) => [asc(event.sortOrder)] },
      photos: { orderBy: (photo, { asc }) => [asc(photo.sortOrder)] },
      stories: { orderBy: (story, { asc }) => [asc(story.sortOrder)] },
      gifts: { orderBy: (gift, { asc }) => [asc(gift.sortOrder)] },
      theme: { columns: { id: true, name: true } },
    },
  });
  if (!invitation) return Response.json({ error: "Undangan tidak ditemukan." }, { status: 404 });

  return Response.json({
    invitation: {
      ...invitation,
      events: invitation.events.map((event) => ({
        ...event,
        startsAt: event.startsAt.toISOString(),
        endsAt: event.endsAt?.toISOString() ?? null,
      })),
      stories: invitation.stories.map((story) => ({
        ...story,
        date: story.date?.toISOString() ?? null,
      })),
    },
  });
}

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
    return Response.json({ error: "Masa aktif paket berakhir. Perpanjang paket untuk mengelola undangan." }, { status: 402 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Data pengaturan tidak valid." }, { status: 400 });
  }
  const parsed = invitationSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data pengaturan tidak valid." }, { status: 400 });
  }
  const [existing] = await db.select({ id: invitations.id, themeId: invitations.themeId })
    .from(invitations).where(and(
      eq(invitations.id, id), eq(invitations.ownerId, user.id), isNull(invitations.deletedAt),
    )).limit(1);
  if (!existing) return Response.json({ error: "Undangan tidak ditemukan." }, { status: 404 });

  const existingPhotos = await db.select({ kind: invitationPhotos.kind })
    .from(invitationPhotos).where(eq(invitationPhotos.invitationId, existing.id));
  const designType = await getAccountInvitationDesignType(user.id, id);
  if (!hasValidInvitationPhotoCounts(
    parsed.data.photos,
    getWeddingGalleryPhotoLimit(designType),
    getWeddingGalleryPhotoCount(existingPhotos),
  )) {
    const limit = getWeddingGalleryPhotoLimit(designType);
    return Response.json({ error: `Paket ${designType === "PREMIUM" ? "Premium" : "Original"} maksimal ${limit} foto gabungan Wedding dan Galeri.` }, { status: 400 });
  }
  const imageUrls = [
    ...(parsed.data.coverPhotoUrl ? [parsed.data.coverPhotoUrl] : []),
    ...parsed.data.photos.map((photo) => photo.url),
  ];
  const mediaStorage = await getMediaStorageConfig();
  if (!imageUrls.every((url) => isValidStoredImageUrl(url, mediaStorage.s3.publicBaseUrl))) {
    return Response.json({ error: "Foto harus berasal dari penyimpanan media yang diizinkan." }, { status: 400 });
  }
  if (parsed.data.events.some((event) => {
    if (!event.mapsUrl) return false;
    const protocol = new URL(event.mapsUrl).protocol;
    return protocol !== "https:" && protocol !== "http:";
  })) {
    return Response.json({ error: "Tautan Maps harus menggunakan HTTP atau HTTPS." }, { status: 400 });
  }
  if (parsed.data.musicUrl) {
    if (!isValidMusicUrl(parsed.data.musicUrl)) {
      return Response.json({ error: "Tautan musik harus berasal dari penyimpanan media yang diizinkan atau menggunakan HTTP/HTTPS." }, { status: 400 });
    }
  }
  if (parsed.data.gifts.some((gift) => {
    const fields = [gift.bankName, gift.accountName, gift.accountNumber];
    return fields.some(Boolean) && fields.some((field) => !field);
  })) {
    return Response.json({ error: "Lengkapi nama bank, nama pemilik, dan nomor rekening untuk setiap rekening." }, { status: 400 });
  }

  const [theme] = await db.select({ id: invitationThemes.id, isActive: invitationThemes.isActive }).from(invitationThemes).where(and(
    eq(invitationThemes.id, parsed.data.themeId),
    isNull(invitationThemes.deletedAt),
  )).limit(1);
  if (!theme || (theme.id !== existing.themeId && !theme.isActive)) {
    return Response.json({ error: "Tema tidak tersedia." }, { status: 400 });
  }

  const data = parsed.data;
  try {
    await db.transaction(async (tx) => {
      await tx.update(invitations).set({
          title: data.title,
          themeId: data.themeId,
          brideName: data.brideName || null,
          brideFather: data.brideFather || null,
          brideMother: data.brideMother || null,
          brideInstagramId: data.brideInstagramId || null,
          groomName: data.groomName || null,
          groomFather: data.groomFather || null,
          groomMother: data.groomMother || null,
          groomInstagramId: data.groomInstagramId || null,
          coverPhotoPositionX: data.coverPhotoPositionX,
          coverPhotoPositionY: data.coverPhotoPositionY,
          description: data.description || null,
          openingMessage: data.openingMessage || null,
          loveStory: data.loveStory || null,
          coverPhotoUrl: data.coverPhotoUrl,
          couplePhotoPositionX: data.couplePhotoPositionX,
          couplePhotoPositionY: data.couplePhotoPositionY,
          musicUrl: data.musicUrl,
          rsvpEnabled: data.rsvpEnabled,
          wishesEnabled: data.wishesEnabled,
          adatKey: data.adatKey,
          adatRitesEnabled: data.adatRitesEnabled,
          adatRites: data.adatRites,
        }).where(eq(invitations.id, existing.id));

      await tx.delete(invitationEvents).where(eq(invitationEvents.invitationId, existing.id));
      if (data.events.length) {
        await tx.insert(invitationEvents).values(data.events.map((event, index) => ({
            invitationId: existing.id,
            name: event.name,
            startsAt: new Date(event.startsAt),
            endsAt: event.endsAt ? new Date(event.endsAt) : null,
            venueName: event.venueName || null,
            address: event.address || null,
            mapsUrl: event.mapsUrl || null,
            sortOrder: index,
          })));
      }

      await tx.delete(invitationPhotos).where(eq(invitationPhotos.invitationId, existing.id));
      if (data.photos.length) {
        await tx.insert(invitationPhotos).values(data.photos.map((photo, index) => ({
            invitationId: existing.id,
            url: photo.url,
            kind: photo.kind,
            sortOrder: index,
          })));
      }

      await tx.delete(invitationStories).where(eq(invitationStories.invitationId, existing.id));
      if (data.stories.length) {
        await tx.insert(invitationStories).values(data.stories.map((story, index) => ({
            invitationId: existing.id,
            title: story.title,
            description: story.description,
            date: story.date ? new Date(story.date) : null,
            sortOrder: index,
          })));
      }

      await tx.delete(weddingGifts).where(eq(weddingGifts.invitationId, existing.id));
      const gifts = data.gifts.filter((gift) => gift.bankName && gift.accountName && gift.accountNumber);
      if (gifts.length) {
        await tx.insert(weddingGifts).values(gifts.map((gift, index) => ({
            invitationId: existing.id,
            bankName: gift.bankName,
            accountName: gift.accountName,
            accountNumber: gift.accountNumber,
            sortOrder: index,
          })));
      }
    });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not save invitation settings:", error);
    return Response.json({ error: "Pengaturan undangan gagal disimpan." }, { status: 500 });
  }
}
