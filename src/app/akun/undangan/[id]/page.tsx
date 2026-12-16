import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { and, asc, eq, isNull } from "drizzle-orm";
import InvitationEditor from "./editor";
import {
  getAccountInvitationDesignType,
  getAccountSession,
  hasActiveAccountSubscription,
  hasExpiredAccountSubscription,
} from "@/lib/account-auth";
import { getMediaStorageUploadOptions } from "@/lib/integration-settings";
import { db } from "@/lib/db";
import {
  invitationEvents,
  invitationPhotos,
  invitationStories,
  invitationThemes,
  invitations,
  musicLibrary as musicLibraryTable,
  weddingGifts,
} from "@/lib/db/schema";

function isHttpAudioUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

async function EditorContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const user = await getAccountSession();
  if (!user) {
    const editorPath = `/akun/undangan/${encodeURIComponent(id)}`;
    redirect(`/login?redirectTo=${encodeURIComponent(editorPath)}`);
  }
  const invitation = await db.query.invitations.findFirst({
    where: and(eq(invitations.id, id), eq(invitations.ownerId, user.id), isNull(invitations.deletedAt)),
    with: {
      events: { orderBy: [asc(invitationEvents.sortOrder)] },
      photos: { orderBy: [asc(invitationPhotos.sortOrder)] },
      stories: { orderBy: [asc(invitationStories.sortOrder)] },
      gifts: { orderBy: [asc(weddingGifts.sortOrder)] },
    },
  });
  if (!invitation) redirect("/user");
  if (!(await hasActiveAccountSubscription(user.id, id))) {
    redirect(await hasExpiredAccountSubscription(user.id) ? "/akun/langganan-berakhir" : "/user");
  }
  const designType = await getAccountInvitationDesignType(user.id, id);

  const [themes, musicTracks, mediaStorageOptions] = await Promise.all([
    db.query.invitationThemes.findMany({
      where: isNull(invitationThemes.deletedAt),
      columns: {
        id: true,
        slug: true,
        name: true,
        description: true,
        primaryColor: true,
        secondaryColor: true,
        previewUrl: true,
        isActive: true,
        config: true,
      },
      with: { category: { columns: { name: true } } },
      orderBy: [asc(invitationThemes.name)],
    }),
    db.query.musicLibrary.findMany({
      where: and(eq(musicLibraryTable.isActive, true), eq(musicLibraryTable.isLicensed, true), isNull(musicLibraryTable.deletedAt)),
      columns: { id: true, title: true, artist: true, audioUrl: true },
      orderBy: [asc(musicLibraryTable.category), asc(musicLibraryTable.title)],
    }),
    getMediaStorageUploadOptions(),
  ]);
  const musicLibrary = musicTracks.filter((track) => isHttpAudioUrl(track.audioUrl));

  return (
    <InvitationEditor
      invitation={{
        ...invitation,
        brideName: invitation.brideName,
        brideFather: invitation.brideFather,
        brideMother: invitation.brideMother,
        brideInstagramId: invitation.brideInstagramId,
        groomName: invitation.groomName,
        groomFather: invitation.groomFather,
        groomMother: invitation.groomMother,
        groomInstagramId: invitation.groomInstagramId,
        description: invitation.description,
        openingMessage: invitation.openingMessage,
        loveStory: invitation.loveStory,
        coverPhotoUrl: invitation.coverPhotoUrl,
        musicUrl: invitation.musicUrl,
        createdAt: invitation.createdAt.toISOString(),
        brideNickname: invitation.brideNickname,
        groomNickname: invitation.groomNickname,
        couplePhotoUrl: invitation.couplePhotoUrl,
        events: invitation.events.map((event) => ({
          ...event,
          startsAt: event.startsAt.toISOString(),
          endsAt: event.endsAt?.toISOString() ?? null,
        })),
        stories: invitation.stories.map((story) => ({
          ...story,
          date: story.date?.toISOString() ?? null,
        })),
        gifts: invitation.gifts,
      }}
      themes={themes}
      musicLibrary={musicLibrary}
      mediaStorageProvider={mediaStorageOptions.provider}
      vercelBlobUploadMode={mediaStorageOptions.vercelBlobUploadMode}
      designType={designType}
    />
  );
}

export default function InvitationEditorPage({ params }: PageProps<"/akun/undangan/[id]">) {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#f8f4ec] text-sm text-[#756e63]">Memuat pengaturan undangan...</main>}><EditorContent params={params} /></Suspense>;
}
