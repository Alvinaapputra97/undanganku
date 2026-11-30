import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import InvitationEditor from "./editor";
import { getAccountSession } from "@/lib/account-auth";
import { prisma } from "@/lib/prisma";

async function EditorContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const user = await getAccountSession();
  if (!user) redirect("/login");
  const { id } = await params;
  const [invitation, themes] = await Promise.all([
    prisma.invitation.findFirst({
      where: { id, ownerId: user.id, deletedAt: null },
      include: {
        events: { orderBy: { sortOrder: "asc" } },
        photos: { orderBy: { sortOrder: "asc" } },
        stories: { orderBy: { sortOrder: "asc" } },
        gifts: { orderBy: { sortOrder: "asc" } },
      },
    }),
    prisma.invitationTheme.findMany({
      where: { isActive: true, deletedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  if (!invitation) notFound();

  return (
    <InvitationEditor
      invitation={{
        ...invitation,
        brideName: invitation.brideName,
        brideFather: invitation.brideFather,
        brideMother: invitation.brideMother,
        groomName: invitation.groomName,
        groomFather: invitation.groomFather,
        groomMother: invitation.groomMother,
        description: invitation.description,
        openingMessage: invitation.openingMessage,
        loveStory: invitation.loveStory,
        coverPhotoUrl: invitation.coverPhotoUrl,
        musicUrl: invitation.musicUrl,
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
    />
  );
}

export default function InvitationEditorPage({ params }: PageProps<"/akun/undangan/[id]">) {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#f8f4ec] text-sm text-[#756e63]">Memuat pengaturan undangan...</main>}><EditorContent params={params} /></Suspense>;
}
