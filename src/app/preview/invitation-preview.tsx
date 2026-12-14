"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import InvitationTemplate, { type InvitationTemplateData } from "@/components/templates/invitation-template";
import { resolveStarterTemplate } from "@/lib/starter-templates";
import { normalizeInvitationDesignType } from "@/lib/invitation-design";
import type { WeddingTheme } from "@/lib/themes";

const sampleInvitation: Omit<InvitationTemplateData, "coverImage"> = {
  title: "Hari Bahagia Raka & Ayu",
  slug: null,
  rsvpEnabled: true,
  wishesEnabled: true,
  wishes: [],
  brideName: "Ayu Lestari",
  brideNickname: "Ayu",
  groomName: "Raka Pratama",
  groomNickname: "Raka",
  brideFather: "Santoso",
  brideMother: "Ratna",
  brideInstagramId: "ayu.lestari",
  groomFather: "Haryanto",
  groomMother: "Sulastri",
  groomInstagramId: "raka.pratama",
  date: "2026-12-12T09:00:00+07:00",
  createdAt: "2026-01-01T00:00:00+07:00",
  openingMessage: "Dengan penuh rasa syukur, kami mengundang Anda untuk merayakan hari bahagia kami.",
  description: "Dan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan pasangan-pasangan untukmu.",
  loveStory: "Berawal dari pertemuan sederhana, kami tumbuh bersama dan memutuskan untuk membangun cerita seumur hidup.",
  coupleImage: "/images/wedding-couple.svg",
  brideImage: null,
  groomImage: null,
  greetingName: null,
  musicUrl: null,
  adatKey: "jawa-solo",
  adatRitesEnabled: true,
  adatRites: [
    { id: "siraman", title: "Siraman", description: "Mensucikan diri dengan air kembang sehari sebelum akad." },
    { id: "midodareni", title: "Midodareni", description: "Malam tirakatan, calon pengantin dipingit menjelang ijab." },
    { id: "ijab-panggih", title: "Ijab & Panggih", description: "Akad nikah, lalu temu pengantin dengan balangan gantal dan wijik." },
  ],
  stories: [
    { id: "first-meeting", title: "Pertama Bertemu", date: "2022-05-01T00:00:00+07:00", description: "Sebuah pertemuan sederhana menjadi awal dari cerita yang istimewa." },
    { id: "engagement", title: "Hari Lamaran", date: "2026-06-20T00:00:00+07:00", description: "Dengan restu keluarga, kami memutuskan melangkah ke jenjang berikutnya." },
  ],
  events: [
    {
      id: "akad",
      name: "Akad Nikah",
      startsAt: "2026-12-12T09:00:00+07:00",
      endsAt: "2026-12-12T10:00:00+07:00",
      venueName: "Pendopo Amarta",
      address: "Jl. Kaliurang No. 18, Sleman, Yogyakarta",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Pendopo+Amarta+Sleman+Yogyakarta",
    },
    {
      id: "reception",
      name: "Resepsi",
      startsAt: "2026-12-12T11:00:00+07:00",
      endsAt: "2026-12-12T14:00:00+07:00",
      venueName: "Pendopo Amarta",
      address: "Jl. Kaliurang No. 18, Sleman, Yogyakarta",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Pendopo+Amarta+Sleman+Yogyakarta",
    },
  ],
  photos: [
    { id: "gallery-one", url: "/images/wedding-couple.svg", altText: "Pasangan pengantin", kind: "GALLERY" },
    { id: "gallery-two", url: "/images/tropical-garden.svg", altText: "Dekorasi taman", kind: "PREWEDDING" },
    { id: "gallery-three", url: "/images/joglo-cover.svg", altText: "Arsitektur Joglo", kind: "OTHER" },
  ],
  gifts: [
    { id: "gift-one", bankName: "Bank BCA", accountName: "Ayu Lestari", accountNumber: "1234567890" },
  ],
};

function toDateTimeInput(value: string) {
  const date = new Date(value);
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

export default function InvitationPreview({ themes }: { themes: WeddingTheme[] }) {
  const searchParams = useSearchParams();
  const themeSlug = searchParams.get("tema");
  const embedded = searchParams.get("embed") === "1";
  const fromAdmin = searchParams.get("dari") === "admin";
  const designType = normalizeInvitationDesignType(searchParams.get("versi"));
  const [showSettings, setShowSettings] = useState(false);
  const [demoInvitation, setDemoInvitation] = useState(sampleInvitation);
  const selectedTheme = themeSlug
    ? themes.find((item) => item.slug === themeSlug)
    : themes[0];

  if (!selectedTheme) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f8f4ec] px-6 text-center text-sm text-[#756e63]">
        Tema ini tidak tersedia untuk preview.
      </main>
    );
  }

  const template = resolveStarterTemplate(selectedTheme);
  const invitation: InvitationTemplateData = {
    ...demoInvitation,
    coverImage: selectedTheme.image,
  };

  return (
    <main className={embedded ? "min-h-screen bg-[#eee8de]" : "min-h-screen bg-[#eee8de] px-4 pb-12 sm:px-6"}>
      {!embedded && (
        <header className="mx-auto flex max-w-6xl items-center justify-between py-4">
          <Link
            href={searchParams.get("dari") === "admin" ? "/admin/themes" : "/"}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#514940] hover:text-[#9b4e3f]"
          >
            <ArrowLeft className="size-4" />
            {searchParams.get("dari") === "admin" ? "Kembali ke tema" : "Kembali"}
          </Link>
          <div className="flex items-center gap-3">
            <nav aria-label="Versi demo undangan" className="flex items-center rounded-full border border-[#d7cbb7] bg-white p-1">
              {(["ORIGINAL", "PREMIUM"] as const).map((version) => {
                const params = new URLSearchParams();
                params.set("tema", selectedTheme.slug);
                params.set("versi", version);
                if (fromAdmin) params.set("dari", "admin");
                return (
                  <Link
                    key={version}
                    href={`/preview?${params.toString()}`}
                    aria-current={designType === version ? "page" : undefined}
                    className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                      designType === version ? "bg-[#385a70] text-white" : "text-[#756e63] hover:bg-[#f5f2eb]"
                    }`}
                  >
                    {version === "PREMIUM" ? "Premium" : "Original"}
                  </Link>
                );
              })}
            </nav>
            <span className="hidden text-xs font-medium text-[#756e63] sm:inline">Demo · {selectedTheme.name}</span>
            {fromAdmin && (
              <Button
                type="button"
                onClick={() => setShowSettings((current) => !current)}
                className="rounded-full bg-[#9b4e3f] px-4 py-2 text-xs font-semibold text-white"
              >
                {showSettings ? "Tutup pengaturan" : "Isi undangan"}
              </Button>
            )}
          </div>
        </header>
      )}

      {fromAdmin && showSettings && (
        <section className="mx-auto mb-6 max-w-[980px] rounded-3xl border border-[#dfd5c4] bg-white p-5 sm:p-7">
          <div className="mb-5">
            <h1 className="font-[family-name:var(--font-cormorant)] text-3xl font-semibold">Pengaturan isi undangan</h1>
            <p className="mt-1 text-sm text-[#756e63]">Ubah data contoh untuk melihat perubahan pada preview. Data demo ini tidak disimpan.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">Judul undangan
              <Input value={demoInvitation.title} onChange={(event) => setDemoInvitation((current) => ({ ...current, title: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-[#ded4c2] px-3.5 py-3 outline-none focus:border-[#9b4e3f]" />
            </label>
            <label className="text-sm">Tanggal dan waktu
              <Input
                required
                type="datetime-local"
                value={toDateTimeInput(demoInvitation.date)}
                onChange={(event) => {
                  if (!event.target.value) return;
                  const date = new Date(event.target.value).toISOString();
                  setDemoInvitation((current) => ({
                    ...current,
                    date,
                    events: current.events.map((item, index) => index === 0 ? { ...item, startsAt: date } : item),
                  }));
                }}
                className="mt-1.5 w-full rounded-xl border border-[#ded4c2] px-3.5 py-3 outline-none focus:border-[#9b4e3f]"
              />
            </label>
            <label className="text-sm">Nama pengantin wanita
              <Input value={demoInvitation.brideName} onChange={(event) => setDemoInvitation((current) => ({ ...current, brideName: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-[#ded4c2] px-3.5 py-3 outline-none focus:border-[#9b4e3f]" />
            </label>
            <label className="text-sm">Nama pengantin pria
              <Input value={demoInvitation.groomName} onChange={(event) => setDemoInvitation((current) => ({ ...current, groomName: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-[#ded4c2] px-3.5 py-3 outline-none focus:border-[#9b4e3f]" />
            </label>
            <label className="text-sm sm:col-span-2">Pesan pembuka
              <Textarea rows={3} value={demoInvitation.openingMessage ?? ""} onChange={(event) => setDemoInvitation((current) => ({ ...current, openingMessage: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-[#ded4c2] px-3.5 py-3 outline-none focus:border-[#9b4e3f]" />
            </label>
            <label className="text-sm">Nama tempat acara
              <Input value={demoInvitation.events[0]?.venueName ?? ""} onChange={(event) => setDemoInvitation((current) => ({ ...current, events: current.events.map((item, index) => index === 0 ? { ...item, venueName: event.target.value } : item) }))} className="mt-1.5 w-full rounded-xl border border-[#ded4c2] px-3.5 py-3 outline-none focus:border-[#9b4e3f]" />
            </label>
            <label className="text-sm">Alamat acara
              <Input value={demoInvitation.events[0]?.address ?? ""} onChange={(event) => setDemoInvitation((current) => ({ ...current, events: current.events.map((item, index) => index === 0 ? { ...item, address: event.target.value } : item) }))} className="mt-1.5 w-full rounded-xl border border-[#ded4c2] px-3.5 py-3 outline-none focus:border-[#9b4e3f]" />
            </label>
          </div>
        </section>
      )}

      <div className="mx-auto w-full max-w-[980px]">
        <InvitationTemplate invitation={invitation} theme={template} designType={designType} preview />
      </div>
    </main>
  );
}
