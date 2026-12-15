import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { and, desc, eq, isNotNull, isNull, asc } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  guests,
  invitationEvents,
  invitationPhotos,
  invitationStories,
  invitations,
  rsvps,
  weddingGifts,
  wishes,
} from "@/lib/db/schema";
import InvitationTemplate, { type InvitationTemplateData } from "@/components/templates/invitation-template";
import { resolveStarterTemplate, starterTemplates } from "@/lib/starter-templates";
import { isLocalMediaUrl } from "@/lib/media-storage-types";
import { getYouTubeVideoId, isYouTubeUrl } from "@/lib/youtube";
import { getAccountInvitationDesignType } from "@/lib/account-auth";

const invitationShareTitle = "Undangan Pernikahan";
const invitationShareDescription = "Spesial mengundang untuk menghadiri acara pernikahan kami.";

function getOpenGraphImageUrl(imageUrl: string | null) {
  if (!imageUrl) return undefined;
  if (imageUrl.startsWith("http://") || imageUrl.startsWith("https://")) return imageUrl;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  return appUrl ? new URL(imageUrl, appUrl).toString() : undefined;
}

export async function generateMetadata({
  params,
}: PageProps<"/undangan/[slug]">): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const invitation = await db.query.invitations.findFirst({
    where: and(eq(invitations.slug, slug), eq(invitations.status, "PUBLISHED"), isNull(invitations.deletedAt)),
    columns: { coverPhotoUrl: true },
    with: { theme: { columns: { previewUrl: true } } },
  });
  const image = getOpenGraphImageUrl(invitation?.coverPhotoUrl ?? invitation?.theme?.previewUrl ?? null);
  const openGraph = {
    title: invitationShareTitle,
    description: invitationShareDescription,
    type: "website" as const,
    ...(image ? { images: [{ url: image, alt: "Cover undangan pernikahan" }] } : {}),
  };

  return {
    title: invitationShareTitle,
    description: invitationShareDescription,
    robots: { index: false, follow: false },
    openGraph,
    twitter: {
      card: "summary_large_image",
      title: invitationShareTitle,
      description: invitationShareDescription,
      ...(image ? { images: [image] } : {}),
    },
  };
}

function safeHttpUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function safeMusicUrl(value: string | null) {
  if (value && isYouTubeUrl(value)) return getYouTubeVideoId(value) ? value : null;
  if (value && isLocalMediaUrl(value, "audio")) return value;
  return safeHttpUrl(value);
}

async function PublishedInvitation({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  await connection();
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const token = Array.isArray(query.token) ? query.token[0] : query.token;
  const invitation = await db.query.invitations.findFirst({
    where: and(eq(invitations.slug, slug), eq(invitations.status, "PUBLISHED"), isNull(invitations.deletedAt)),
    with: {
      theme: {
        columns: {
          name: true,
          slug: true,
          description: true,
          primaryColor: true,
          secondaryColor: true,
          previewUrl: true,
          config: true,
        },
      },
      events: { orderBy: [asc(invitationEvents.startsAt), asc(invitationEvents.sortOrder)] },
      photos: { orderBy: [asc(invitationPhotos.sortOrder)] },
      stories: { orderBy: [asc(invitationStories.sortOrder)] },
      gifts: { orderBy: [asc(weddingGifts.sortOrder)] },
      guests: {
        where: and(eq(guests.token, token ?? ""), isNull(guests.deletedAt)),
        columns: { name: true },
        limit: 1,
      },
      rsvps: {
        where: and(eq(rsvps.isApproved, true), isNotNull(rsvps.message)),
        columns: { id: true, guestName: true, message: true, status: true, createdAt: true },
        orderBy: [desc(rsvps.createdAt)],
        limit: 30,
      },
      wishes: {
        where: and(eq(wishes.isApproved, true), eq(wishes.isHidden, false)),
        columns: { id: true, name: true, message: true, attendance: true, createdAt: true },
        orderBy: [desc(wishes.createdAt)],
        limit: 30,
      },
    },
  });
  if (!invitation) notFound();

  const designType = await getAccountInvitationDesignType(invitation.ownerId);
  const template = invitation.theme
    ? resolveStarterTemplate(invitation.theme)
    : starterTemplates[0];
  const firstEventDate = invitation.events[0]?.startsAt.toISOString();
  const personalGuest = invitation.guests[0] ?? null;
  const templateData: InvitationTemplateData = {
    title: invitation.title,
    slug: invitation.slug,
    rsvpEnabled: invitation.rsvpEnabled,
    wishesEnabled: invitation.wishesEnabled,
    wishes: [
      ...invitation.wishes.map((wish) => ({
        id: wish.id,
        name: wish.name,
        message: wish.message,
        attendance: wish.attendance,
        createdAt: wish.createdAt,
      })),
      ...invitation.rsvps.flatMap((rsvp) => rsvp.message ? [{
        id: rsvp.id,
        name: rsvp.guestName ?? "Tamu",
        message: rsvp.message,
        attendance: rsvp.status,
        createdAt: rsvp.createdAt,
      }] : []),
    ]
      .sort((first, second) => second.createdAt.getTime() - first.createdAt.getTime())
      .slice(0, 30)
      .map(({ id, name, message, attendance }) => ({ id, name, message, attendance })),
    brideName: invitation.brideName ?? "Mempelai wanita",
    brideNickname: invitation.brideNickname,
    groomName: invitation.groomName ?? "Mempelai pria",
    groomNickname: invitation.groomNickname,
    brideFather: invitation.brideFather,
    brideMother: invitation.brideMother,
    brideInstagramId: invitation.brideInstagramId,
    groomFather: invitation.groomFather,
    groomMother: invitation.groomMother,
    groomInstagramId: invitation.groomInstagramId,
    date: firstEventDate ?? invitation.publishedAt?.toISOString() ?? invitation.createdAt.toISOString(),
    createdAt: invitation.createdAt.toISOString(),
    openingMessage: invitation.openingMessage,
    description: invitation.description,
    loveStory: invitation.loveStory,
    coverImage: invitation.coverPhotoUrl ?? invitation.theme?.previewUrl ?? null,
    coverImagePositionX: invitation.coverPhotoPositionX,
    coverImagePositionY: invitation.coverPhotoPositionY,
    coupleImage: invitation.couplePhotoUrl
      ?? invitation.coverPhotoUrl
      ?? null,
    coupleImagePositionX: invitation.couplePhotoPositionX,
    coupleImagePositionY: invitation.couplePhotoPositionY,
    brideImage: invitation.photos.find((photo) => photo.kind === "BRIDE")?.url ?? null,
    groomImage: invitation.photos.find((photo) => photo.kind === "GROOM")?.url ?? null,
    greetingName: personalGuest?.name ?? null,
    musicUrl: safeMusicUrl(invitation.musicUrl),
    adatKey: invitation.adatKey,
    adatRitesEnabled: invitation.adatRitesEnabled,
    adatRites: invitation.adatRites.map((rite, index) => ({
      id: `${invitation.id}-adat-${index}`,
      title: rite.title,
      description: rite.description,
    })),
    stories: invitation.stories.map((story) => ({
      id: story.id,
      title: story.title,
      date: story.date?.toISOString() ?? null,
      description: story.description,
    })),
    events: invitation.events.map((event) => ({
      id: event.id,
      name: event.name,
      startsAt: event.startsAt.toISOString(),
      endsAt: event.endsAt?.toISOString() ?? null,
      venueName: event.venueName,
      address: event.address,
      mapsUrl: safeHttpUrl(event.mapsUrl),
    })),
    photos: invitation.photos.map((photo) => ({
      id: photo.id,
      url: photo.url,
      altText: photo.altText,
      kind: photo.kind,
    })),
    gifts: invitation.gifts.map((gift) => ({
      id: gift.id,
      bankName: gift.bankName,
      accountName: gift.accountName,
      accountNumber: gift.accountNumber,
    })),
  };

  return (
    <InvitationTemplate invitation={templateData} theme={template} designType={designType} />
  );
}

export default function PublicInvitationPage(props: PageProps<"/undangan/[slug]">) {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#f8f4ec] text-sm text-[#756e63]">Memuat undangan...</main>}><PublishedInvitation params={props.params} searchParams={props.searchParams} /></Suspense>;
}
