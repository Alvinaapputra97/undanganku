import { z } from "zod";
import { getAccountSession } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { isCloudinaryImageUrl } from "@/lib/cloudinary";
import { prisma } from "@/lib/prisma";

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

const invitationSchema = z.object({
  title: z.string().trim().min(2).max(120),
  themeId: z.string().min(1).max(64),
  brideName: z.string().trim().max(120),
  brideFather: z.string().trim().max(120),
  brideMother: z.string().trim().max(120),
  groomName: z.string().trim().max(120),
  groomFather: z.string().trim().max(120),
  groomMother: z.string().trim().max(120),
  description: z.string().trim().max(2000),
  openingMessage: z.string().trim().max(2000),
  loveStory: z.string().trim().max(5000),
  coverPhotoUrl: z.string().url().max(2048).nullable(),
  musicUrl: z.string().url().max(2048).nullable(),
  photos: z.array(z.string().url().max(2048)).max(8),
  events: z.array(eventSchema).max(4),
  stories: z.array(storySchema).max(20),
  gifts: z.array(giftSchema).max(10),
  rsvpEnabled: z.boolean(),
  wishesEnabled: z.boolean(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getAccountSession();
  if (!user) return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  const { id } = await params;
  const invitation = await prisma.invitation.findFirst({
    where: { id, ownerId: user.id, deletedAt: null },
    include: {
      events: { orderBy: { sortOrder: "asc" } },
      photos: { orderBy: { sortOrder: "asc" } },
      stories: { orderBy: { sortOrder: "asc" } },
      gifts: { orderBy: { sortOrder: "asc" } },
      theme: { select: { id: true, name: true } },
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
  const imageUrls = [
    ...(parsed.data.coverPhotoUrl ? [parsed.data.coverPhotoUrl] : []),
    ...parsed.data.photos,
  ];
  if (!imageUrls.every(isCloudinaryImageUrl)) {
    return Response.json({ error: "Foto harus diunggah melalui penyimpanan Cloudinary." }, { status: 400 });
  }
  if (parsed.data.events.some((event) => {
    if (!event.mapsUrl) return false;
    const protocol = new URL(event.mapsUrl).protocol;
    return protocol !== "https:" && protocol !== "http:";
  })) {
    return Response.json({ error: "Tautan Maps harus menggunakan HTTP atau HTTPS." }, { status: 400 });
  }
  if (parsed.data.musicUrl) {
    const protocol = new URL(parsed.data.musicUrl).protocol;
    if (protocol !== "https:" && protocol !== "http:") {
      return Response.json({ error: "Tautan musik harus menggunakan HTTP atau HTTPS." }, { status: 400 });
    }
  }
  if (parsed.data.gifts.some((gift) => {
    const fields = [gift.bankName, gift.accountName, gift.accountNumber];
    return fields.some(Boolean) && fields.some((field) => !field);
  })) {
    return Response.json({ error: "Lengkapi nama bank, nama pemilik, dan nomor rekening untuk setiap rekening." }, { status: 400 });
  }

  const { id } = await params;
  const existing = await prisma.invitation.findFirst({
    where: { id, ownerId: user.id, deletedAt: null },
    select: { id: true },
  });
  if (!existing) return Response.json({ error: "Undangan tidak ditemukan." }, { status: 404 });

  const theme = await prisma.invitationTheme.findFirst({
    where: { id: parsed.data.themeId, isActive: true, deletedAt: null },
    select: { id: true },
  });
  if (!theme) return Response.json({ error: "Tema tidak tersedia." }, { status: 400 });

  const data = parsed.data;
  try {
    await prisma.$transaction(async (tx) => {
      await tx.invitation.update({
        where: { id: existing.id },
        data: {
          title: data.title,
          themeId: data.themeId,
          brideName: data.brideName || null,
          brideFather: data.brideFather || null,
          brideMother: data.brideMother || null,
          groomName: data.groomName || null,
          groomFather: data.groomFather || null,
          groomMother: data.groomMother || null,
          description: data.description || null,
          openingMessage: data.openingMessage || null,
          loveStory: data.loveStory || null,
          coverPhotoUrl: data.coverPhotoUrl,
          musicUrl: data.musicUrl,
          rsvpEnabled: data.rsvpEnabled,
          wishesEnabled: data.wishesEnabled,
        },
      });

      await tx.invitationEvent.deleteMany({ where: { invitationId: existing.id } });
      if (data.events.length) {
        await tx.invitationEvent.createMany({
          data: data.events.map((event, index) => ({
            invitationId: existing.id,
            name: event.name,
            startsAt: new Date(event.startsAt),
            endsAt: event.endsAt ? new Date(event.endsAt) : null,
            venueName: event.venueName || null,
            address: event.address || null,
            mapsUrl: event.mapsUrl || null,
            sortOrder: index,
          })),
        });
      }

      await tx.invitationPhoto.deleteMany({ where: { invitationId: existing.id } });
      if (data.photos.length) {
        await tx.invitationPhoto.createMany({
          data: data.photos.map((url, index) => ({
            invitationId: existing.id,
            url,
            kind: "GALLERY",
            sortOrder: index,
          })),
        });
      }

      await tx.invitationStory.deleteMany({ where: { invitationId: existing.id } });
      if (data.stories.length) {
        await tx.invitationStory.createMany({
          data: data.stories.map((story, index) => ({
            invitationId: existing.id,
            title: story.title,
            description: story.description,
            date: story.date ? new Date(story.date) : null,
            sortOrder: index,
          })),
        });
      }

      await tx.weddingGift.deleteMany({ where: { invitationId: existing.id } });
      const gifts = data.gifts.filter((gift) => gift.bankName && gift.accountName && gift.accountNumber);
      if (gifts.length) {
        await tx.weddingGift.createMany({
          data: gifts.map((gift, index) => ({
            invitationId: existing.id,
            bankName: gift.bankName,
            accountName: gift.accountName,
            accountNumber: gift.accountNumber,
            sortOrder: index,
          })),
        });
      }
    });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Could not save invitation settings:", error);
    return Response.json({ error: "Pengaturan undangan gagal disimpan." }, { status: 500 });
  }
}
