import Image from "next/image";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { CalendarDays, Heart, MapPin } from "lucide-react";
import { prisma } from "@/lib/prisma";
import InvitationOpener from "./invitation-opener";

export const metadata = {
  title: "Undangan Pernikahan",
  robots: { index: false, follow: false },
};

function safeHttpUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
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
  const invitation = await prisma.invitation.findFirst({
    where: { slug, status: "PUBLISHED", deletedAt: null },
    include: {
      theme: { select: { name: true, primaryColor: true, secondaryColor: true, previewUrl: true } },
      events: { orderBy: [{ startsAt: "asc" }, { sortOrder: "asc" }] },
      photos: { orderBy: { sortOrder: "asc" } },
      stories: { orderBy: { sortOrder: "asc" } },
      gifts: { orderBy: { sortOrder: "asc" } },
      guests: token ? {
        where: { token, deletedAt: null },
        select: { name: true },
        take: 1,
      } : false,
    },
  });
  if (!invitation) notFound();

  const greetingName = invitation.guests[0]?.name;
  const primaryColor = invitation.theme?.primaryColor ?? "#754638";
  const cover = invitation.coverPhotoUrl ?? invitation.theme?.previewUrl;
  const musicUrl = safeHttpUrl(invitation.musicUrl);

  return (
    <InvitationOpener
      openingMessage={invitation.openingMessage}
      musicUrl={musicUrl}
      coupleNames={`${invitation.brideName ?? "Mempelai wanita"} & ${invitation.groomName ?? "Mempelai pria"}`}
    >
    <main className="min-h-screen bg-[#f8f4ec] px-4 py-8 sm:px-6">
      <article className="mx-auto max-w-3xl overflow-hidden rounded-[2rem] border border-[#dfd5c4] bg-white shadow-xl shadow-[#2d261f]/10">
        <section className="relative flex min-h-[620px] flex-col items-center justify-center overflow-hidden px-7 py-16 text-center text-white">
          {cover && <Image src={cover} alt="" fill priority unoptimized className="object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/30 to-black/75" />
          <div className="relative z-10 max-w-xl">
            <Heart className="mx-auto size-8 fill-white/80" />
            <p className="mt-7 text-xs uppercase tracking-[0.35em]">Undangan Pernikahan</p>
            <h1 className="mt-6 font-[family-name:var(--font-cormorant)] text-5xl font-semibold leading-tight sm:text-7xl">
              {invitation.brideName} <span className="text-4xl italic">&amp;</span> {invitation.groomName}
            </h1>
            <p className="mt-5 text-lg">{invitation.title}</p>
            {greetingName && <p className="mt-8 rounded-full border border-white/40 bg-white/10 px-5 py-3 text-sm backdrop-blur">Kepada Yth. {greetingName}</p>}
            {invitation.description && <p className="mx-auto mt-8 max-w-lg text-sm leading-7 text-white/85">{invitation.description}</p>}
            {invitation.theme?.name && <p className="mt-10 text-[10px] uppercase tracking-[0.25em] text-white/70">{invitation.theme.name}</p>}
          </div>
        </section>

        <section className="px-6 py-10 text-center sm:px-12" style={{ color: primaryColor }}>
          <p className="text-xs uppercase tracking-[0.2em] text-[#827866]">Dengan penuh rasa syukur</p>
          <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-3xl font-semibold">Kami mengundang Anda</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div className="rounded-2xl bg-[#f8f4ec] p-5">
              <p className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">{invitation.brideName}</p>
              {(invitation.brideFather || invitation.brideMother) && <p className="mt-2 text-sm text-[#756e63]">Putri dari {invitation.brideFather ? `Bapak ${invitation.brideFather}` : ""}{invitation.brideFather && invitation.brideMother ? " dan " : ""}{invitation.brideMother ? `Ibu ${invitation.brideMother}` : ""}</p>}
            </div>
            <div className="rounded-2xl bg-[#f8f4ec] p-5">
              <p className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">{invitation.groomName}</p>
              {(invitation.groomFather || invitation.groomMother) && <p className="mt-2 text-sm text-[#756e63]">Putra dari {invitation.groomFather ? `Bapak ${invitation.groomFather}` : ""}{invitation.groomFather && invitation.groomMother ? " dan " : ""}{invitation.groomMother ? `Ibu ${invitation.groomMother}` : ""}</p>}
            </div>
          </div>
        </section>

        {invitation.events.length > 0 && (
          <section className="border-t border-[#eee8de] px-6 py-10 sm:px-12">
            <h2 className="text-center font-[family-name:var(--font-cormorant)] text-3xl font-semibold" style={{ color: primaryColor }}>Waktu &amp; tempat</h2>
            <div className="mt-6 space-y-4">
              {invitation.events.map((event) => (
                <article key={event.id} className="rounded-2xl bg-[#f8f4ec] p-5">
                  <h3 className="font-semibold">{event.name}</h3>
                  <p className="mt-2 flex items-center gap-2 text-sm text-[#62594e]"><CalendarDays className="size-4 shrink-0" />{new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(event.startsAt)} WIB</p>
                  {event.venueName && <p className="mt-2 flex items-center gap-2 text-sm text-[#62594e]"><MapPin className="size-4 shrink-0" />{event.venueName}</p>}
                  {event.address && <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#756e63]">{event.address}</p>}
                  {safeHttpUrl(event.mapsUrl) && <a href={safeHttpUrl(event.mapsUrl) ?? undefined} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-semibold underline" style={{ color: primaryColor }}>Buka lokasi di Maps</a>}
                </article>
              ))}
            </div>
          </section>
        )}

        {invitation.loveStory && <section className="border-t border-[#eee8de] px-6 py-10 text-center sm:px-12"><h2 className="font-[family-name:var(--font-cormorant)] text-3xl font-semibold" style={{ color: primaryColor }}>Our Story</h2><p className="mt-4 whitespace-pre-line text-sm leading-7 text-[#62594e]">{invitation.loveStory}</p></section>}

        {invitation.gifts.length > 0 && <section className="border-t border-[#eee8de] px-6 py-10 sm:px-12"><h2 className="text-center font-[family-name:var(--font-cormorant)] text-3xl font-semibold" style={{ color: primaryColor }}>Kirim hadiah</h2><p className="mt-2 text-center text-sm text-[#756e63]">Doa dan kehadiran Anda merupakan hadiah terindah bagi kami.</p><div className="mt-5 grid gap-3 sm:grid-cols-2">{invitation.gifts.map((gift) => <article key={gift.id} className="rounded-2xl bg-[#f8f4ec] p-5"><p className="font-semibold" style={{ color: primaryColor }}>{gift.bankName}</p><p className="mt-2 text-sm text-[#756e63]">Atas nama {gift.accountName}</p><p className="mt-1 break-all font-mono text-lg tracking-wide text-[#2d261f]">{gift.accountNumber}</p></article>)}</div></section>}

        {invitation.stories.length > 0 && <section className="border-t border-[#eee8de] px-6 py-10 sm:px-12"><h2 className="text-center font-[family-name:var(--font-cormorant)] text-3xl font-semibold" style={{ color: primaryColor }}>Story of Journey</h2><div className="mt-6 space-y-4">{invitation.stories.map((story) => <article key={story.id} className="border-l-2 pl-4" style={{ borderColor: invitation.theme?.secondaryColor ?? primaryColor }}><h3 className="font-semibold">{story.title}</h3>{story.date && <p className="mt-1 text-xs text-[#827866]">{new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(story.date)}</p>}<p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#756e63]">{story.description}</p></article>)}</div></section>}

        {invitation.photos.length > 0 && <section className="border-t border-[#eee8de] px-6 py-10 sm:px-12"><h2 className="text-center font-[family-name:var(--font-cormorant)] text-3xl font-semibold" style={{ color: primaryColor }}>Galeri</h2><div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">{invitation.photos.map((photo) => <div key={photo.id} className="relative aspect-square overflow-hidden rounded-xl"><Image src={photo.url} alt="Foto pasangan" fill unoptimized className="object-cover" /></div>)}</div></section>}

        <footer className="border-t border-[#eee8de] px-6 py-8 text-center text-xs text-[#827866]">
          Terima kasih atas doa dan kehadiran Anda.
        </footer>
      </article>
    </main>
    </InvitationOpener>
  );
}

export default function PublicInvitationPage(props: PageProps<"/undangan/[slug]">) {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#f8f4ec] text-sm text-[#756e63]">Memuat undangan...</main>}><PublishedInvitation params={props.params} searchParams={props.searchParams} /></Suspense>;
}
