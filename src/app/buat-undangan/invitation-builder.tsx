"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ImagePlus,
  Plus,
  Trash2,
} from "lucide-react";
import type { WeddingTheme } from "@/lib/themes";
import InvitationTemplate, { type InvitationTemplateData } from "@/components/templates/invitation-template";
import { resolveStarterTemplate } from "@/lib/starter-templates";
import { findLastEventWithLocation } from "@/lib/event-location";

type EventDraft = {
  id: string;
  type: string;
  date: string;
  startsAt: string;
  endsAt: string;
  venue: string;
  address: string;
  mapsUrl: string;
};

type StoryDraft = {
  id: string;
  title: string;
  date: string;
  description: string;
};

type LocalPhoto = {
  id: string;
  src: string;
  name: string;
};

const fieldClass =
  "mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3.5 py-3 text-sm text-[#2d261f] outline-none transition placeholder:text-[#aaa092] focus:border-[#9b4e3f] focus:ring-2 focus:ring-[#9b4e3f]/10";

function safeMapUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

function parseParents(value: string) {
  const [father, mother] = value.split(/\s*(?:&|dan)\s*/i).map((name) =>
    name.replace(/^(?:Bapak|Ayah|Ibu)\s+/i, "").trim(),
  );
  return { father: father || null, mother: mother || null };
}

export default function InvitationBuilder({ themes }: { themes: WeddingTheme[] }) {
  const searchParams = useSearchParams();
  const themeSlug = searchParams.get("tema");
  const theme =
    themes.find((item) => item.slug === themeSlug) ?? themes[0];
  const previewUrls = useRef<string[]>([]);
  const [groomName, setGroomName] = useState("");
  const [brideName, setBrideName] = useState("");
  const [groomParents, setGroomParents] = useState("");
  const [brideParents, setBrideParents] = useState("");
  const [coverPhoto, setCoverPhoto] = useState<LocalPhoto | null>(null);
  const [gallery, setGallery] = useState<LocalPhoto[]>([]);
  const [uploadError, setUploadError] = useState("");
  const [events, setEvents] = useState<EventDraft[]>([
    {
      id: "event-akad",
      type: "Akad",
      date: "2026-12-12",
      startsAt: "09:00",
      endsAt: "10:00",
      venue: "",
      address: "",
      mapsUrl: "",
    },
    {
      id: "event-resepsi",
      type: "Resepsi",
      date: "2026-12-12",
      startsAt: "11:00",
      endsAt: "14:00",
      venue: "",
      address: "",
      mapsUrl: "",
    },
  ]);
  const [stories, setStories] = useState<StoryDraft[]>([
    { id: "story-meeting", title: "Pertemuan pertama", date: "", description: "" },
    { id: "story-proposal", title: "Lamaran", date: "", description: "" },
    { id: "story-wedding", title: "Hari pernikahan", date: "", description: "" },
  ]);
  const [rsvpEnabled, setRsvpEnabled] = useState(true);
  const [wishesEnabled, setWishesEnabled] = useState(true);

  useEffect(
    () => () => {
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    },
    [],
  );

  if (!theme) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f8f4ec] px-6 text-center text-sm text-[#756e63]">
        Belum ada tema aktif di database.
      </main>
    );
  }

  function makePhoto(file: File): LocalPhoto {
    const src = URL.createObjectURL(file);
    previewUrls.current.push(src);
    return {
      id: `${file.name}-${file.lastModified}-${Math.random()}`,
      src,
      name: file.name,
    };
  }

  function handleCoverChange(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
      setUploadError("Pilih file gambar berukuran maksimal 5 MB.");
      return;
    }

    setUploadError("");
    if (coverPhoto) {
      URL.revokeObjectURL(coverPhoto.src);
      previewUrls.current = previewUrls.current.filter(
        (url) => url !== coverPhoto.src,
      );
    }
    setCoverPhoto(makePhoto(file));
  }

  function handleGalleryChange(files: FileList | null) {
    if (!files?.length) return;
    const remaining = Math.max(0, 8 - gallery.length);
    const selectedFiles = Array.from(files);
    const accepted = selectedFiles
      .filter(
        (file) =>
          file.type.startsWith("image/") && file.size <= 5 * 1024 * 1024,
      )
      .slice(0, remaining);

    if (accepted.length !== selectedFiles.length) {
      setUploadError("Galeri maksimal 8 gambar; setiap gambar maksimal 5 MB.");
    } else {
      setUploadError("");
    }

    setGallery((current) => [...current, ...accepted.map(makePhoto)]);
  }

  function removePhoto(photo: LocalPhoto) {
    URL.revokeObjectURL(photo.src);
    previewUrls.current = previewUrls.current.filter(
      (url) => url !== photo.src,
    );
    if (coverPhoto?.id === photo.id) {
      setCoverPhoto(null);
    } else {
      setGallery((current) => current.filter((item) => item.id !== photo.id));
    }
  }

  function updateEvent(id: string, field: keyof EventDraft, value: string) {
    setEvents((current) =>
      current.map((event) =>
        event.id === id ? { ...event, [field]: value } : event,
      ),
    );
  }

  function updateStory(id: string, field: keyof StoryDraft, value: string) {
    setStories((current) =>
      current.map((story) =>
        story.id === id ? { ...story, [field]: value } : story,
      ),
    );
  }

  function addEvent() {
    setEvents((current) => {
      if (current.length >= 4) return current;
      const previousLocation = findLastEventWithLocation(current);
      return [...current, {
        id: `event-${crypto.randomUUID()}`,
        type: "Acara Adat",
        date: "",
        startsAt: "",
        endsAt: "",
        venue: previousLocation?.venue ?? "",
        address: previousLocation?.address ?? "",
        mapsUrl: previousLocation?.mapsUrl ?? "",
      }];
    });
  }

  function addStory() {
    setStories((current) => [
      ...current,
      {
        id: `story-${crypto.randomUUID()}`,
        title: "",
        date: "",
        description: "",
      },
    ]);
  }

  const coverSrc = coverPhoto?.src ?? theme.image;
  const template = resolveStarterTemplate(theme);
  const firstEvent = events[0];
  const previewDate = firstEvent?.date
    ? new Date(`${firstEvent.date}T${firstEvent.startsAt || "00:00"}:00+07:00`).toISOString()
    : "2026-12-12T09:00:00+07:00";
  const groomFamily = parseParents(groomParents);
  const brideFamily = parseParents(brideParents);
  const previewInvitation: InvitationTemplateData = {
    title: `Pernikahan ${groomName || "Mempelai Pria"} & ${brideName || "Mempelai Wanita"}`,
    slug: null,
    rsvpEnabled: true,
    wishesEnabled: true,
    wishes: [],
    brideName: brideName || "Mempelai Wanita",
    brideNickname: null,
    groomName: groomName || "Mempelai Pria",
    groomNickname: null,
    brideFather: brideFamily.father,
    brideMother: brideFamily.mother,
    brideInstagramId: null,
    groomFather: groomFamily.father,
    groomMother: groomFamily.mother,
    groomInstagramId: null,
    date: previewDate,
    createdAt: previewDate,
    openingMessage: "Dengan penuh rasa syukur, kami mengundang Anda untuk merayakan hari bahagia kami.",
    description: null,
    loveStory: null,
    coverImage: coverSrc,
    coupleImage: coverSrc,
    brideImage: null,
    groomImage: null,
    greetingName: null,
    musicUrl: null,
    adatKey: null,
    adatRitesEnabled: false,
    adatRites: [],
    stories: stories
      .filter((story) => story.title || story.description)
      .map((story) => ({
        id: story.id,
        title: story.title || "Cerita perjalanan",
        date: story.date ? new Date(`${story.date}T00:00:00+07:00`).toISOString() : null,
        description: story.description,
      })),
    events: events
      .filter((event) => event.date)
      .map((event) => ({
        id: event.id,
        name: event.type,
        startsAt: new Date(`${event.date}T${event.startsAt || "00:00"}:00+07:00`).toISOString(),
        endsAt: event.endsAt
          ? new Date(`${event.date}T${event.endsAt}:00+07:00`).toISOString()
          : null,
        venueName: event.venue || null,
        address: event.address || null,
        mapsUrl: safeMapUrl(event.mapsUrl) ?? null,
      })),
    photos: gallery.map((photo) => ({ id: photo.id, url: photo.src, altText: photo.name, kind: "GALLERY" })),
    gifts: [],
  };

  return (
    <main className="min-h-screen bg-[#f8f4ec] px-4 pb-14 sm:px-6">
      <header className="mx-auto flex max-w-7xl items-center justify-between py-5">
        <Link
          href={`/preview?tema=${theme.slug}`}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#514940] hover:text-[#9b4e3f]"
        >
          <ArrowLeft className="size-4" />
          Kembali ke preview
        </Link>
        <span className="rounded-full border border-[#d8ccb8] bg-white/70 px-3 py-1.5 text-xs text-[#756e63]">
          Tema: <strong className="text-[#49362f]">{theme.name}</strong>
        </span>
      </header>

      <div className="mx-auto max-w-7xl">
        <div className="mb-7">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">
            Editor undangan
          </p>
          <h1 className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-semibold md:text-5xl">
            Lengkapi cerita hari bahagiamu
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-[#756e63]">
            Isi detail pasangan, acara, lokasi, foto, dan story of journey.
            Panel preview di sebelah akan mengikuti perubahanmu.
          </p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[#e7d7b8] bg-[#fff9eb] px-3 py-2 text-xs text-[#766342]">
            <span className="size-2 rounded-full bg-[#b49a66]" />
            Mode preview lokal: data belum tersimpan ke akun atau database.
          </p>
        </div>

        <div className="grid gap-7 lg:grid-cols-[minmax(0,1.3fr)_minmax(320px,.7fr)] lg:items-start">
          <div className="space-y-6">
            <section className="rounded-3xl border border-[#e1d8ca] bg-white p-5 sm:p-7">
              <div className="mb-5">
                <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">
                  1. Data mempelai
                </h2>
                <p className="mt-1 text-xs text-[#827866]">
                  Nama dan informasi orang tua yang akan tampil pada undangan.
                </p>
              </div>
              <div className="grid gap-5 md:grid-cols-2">
                <fieldset className="space-y-3">
                  <legend className="text-sm font-semibold text-[#49362f]">
                    Mempelai pria
                  </legend>
                  <label className="block text-xs text-[#756e63]">
                    Nama lengkap
                    <Input
                      className={fieldClass}
                      value={groomName}
                      onChange={(event) => setGroomName(event.target.value)}
                      placeholder="Contoh: Raka Pratama"
                    />
                  </label>
                  <label className="block text-xs text-[#756e63]">
                    Nama orang tua
                    <Input
                      className={fieldClass}
                      value={groomParents}
                      onChange={(event) => setGroomParents(event.target.value)}
                      placeholder="Bapak ... & Ibu ..."
                    />
                  </label>
                </fieldset>
                <fieldset className="space-y-3">
                  <legend className="text-sm font-semibold text-[#49362f]">
                    Mempelai wanita
                  </legend>
                  <label className="block text-xs text-[#756e63]">
                    Nama lengkap
                    <Input
                      className={fieldClass}
                      value={brideName}
                      onChange={(event) => setBrideName(event.target.value)}
                      placeholder="Contoh: Ayu Lestari"
                    />
                  </label>
                  <label className="block text-xs text-[#756e63]">
                    Nama orang tua
                    <Input
                      className={fieldClass}
                      value={brideParents}
                      onChange={(event) => setBrideParents(event.target.value)}
                      placeholder="Bapak ... & Ibu ..."
                    />
                  </label>
                </fieldset>
              </div>
              <div className="mt-5">
                <label className="block text-xs font-medium text-[#756e63]">
                  Foto cover / pasangan
                  <Input
                    type="file"
                    accept="image/*"
                    className="mt-2 block w-full cursor-pointer rounded-xl border border-dashed border-[#cfc5b5] bg-[#faf7f0] p-3 text-xs text-[#756e63] file:mr-3 file:rounded-full file:border-0 file:bg-[#efe6d7] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#49362f]"
                    onChange={(event) =>
                      handleCoverChange(event.target.files?.[0])
                    }
                  />
                </label>
              </div>
            </section>

            <section className="rounded-3xl border border-[#e1d8ca] bg-white p-5 sm:p-7">
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">
                    2. Acara &amp; lokasi
                  </h2>
                  <p className="mt-1 text-xs text-[#827866]">
                    Tambahkan akad, resepsi, atau acara adat.
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={addEvent}
                  disabled={events.length >= 4}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#d7cbb7] px-3 py-2 text-xs font-semibold text-[#514940] transition hover:border-[#9b4e3f] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="size-3.5" />
                  Tambah acara
                </Button>
              </div>
              <div className="space-y-5">
                {events.map((event, index) => (
                  <fieldset
                    key={event.id}
                    className="rounded-2xl border border-[#ece5d9] bg-[#fdfbf7] p-4"
                  >
                    <div className="mb-4 flex items-center justify-between gap-4">
                      <legend className="text-sm font-semibold text-[#49362f]">
                        Acara {index + 1}
                      </legend>
                      {events.length > 1 && (
                        <Button
                          type="button"
                          aria-label={`Hapus acara ${event.type}`}
                          onClick={() =>
                            setEvents((current) =>
                              current.filter((item) => item.id !== event.id),
                            )
                          }
                          className="rounded-full p-2 text-[#9b4e3f] hover:bg-[#f5e9e4]"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-xs text-[#756e63]">
                        Jenis acara
                        <NativeSelect
                          className={fieldClass}
                          value={event.type}
                          onChange={(e) =>
                            updateEvent(event.id, "type", e.target.value)
                          }
                        >
                          {[
                            "Akad",
                            "Resepsi",
                            "Ngunduh Mantu",
                            "Acara Adat",
                            "Lainnya",
                          ].map((type) => (
                            <option key={type}>{type}</option>
                          ))}
                        </NativeSelect>
                      </label>
                      <label className="block text-xs text-[#756e63]">
                        Tanggal
                        <Input
                          type="date"
                          className={fieldClass}
                          value={event.date}
                          onChange={(e) =>
                            updateEvent(event.id, "date", e.target.value)
                          }
                        />
                      </label>
                      <label className="block text-xs text-[#756e63]">
                        Waktu mulai
                        <Input
                          type="time"
                          className={fieldClass}
                          value={event.startsAt}
                          onChange={(e) =>
                            updateEvent(event.id, "startsAt", e.target.value)
                          }
                        />
                      </label>
                      <label className="block text-xs text-[#756e63]">
                        Waktu selesai
                        <Input
                          type="time"
                          className={fieldClass}
                          value={event.endsAt}
                          onChange={(e) =>
                            updateEvent(event.id, "endsAt", e.target.value)
                          }
                        />
                      </label>
                      <label className="block text-xs text-[#756e63] sm:col-span-2">
                        Nama gedung / lokasi
                        <Input
                          className={fieldClass}
                          value={event.venue}
                          onChange={(e) =>
                            updateEvent(event.id, "venue", e.target.value)
                          }
                          placeholder="Contoh: Pendopo Amarta"
                        />
                      </label>
                      <label className="block text-xs text-[#756e63] sm:col-span-2">
                        Alamat lengkap
                        <Textarea
                          className={`${fieldClass} min-h-20 resize-y`}
                          value={event.address}
                          onChange={(e) =>
                            updateEvent(event.id, "address", e.target.value)
                          }
                          placeholder="Jalan, kota, provinsi"
                        />
                      </label>
                      <label className="block text-xs text-[#756e63] sm:col-span-2">
                        Google Maps URL
                        <Input
                          type="url"
                          className={fieldClass}
                          value={event.mapsUrl}
                          onChange={(e) =>
                            updateEvent(event.id, "mapsUrl", e.target.value)
                          }
                          placeholder="https://maps.google.com/..."
                        />
                      </label>
                    </div>
                  </fieldset>
                ))}
              </div>
            </section>

            <section className="rounded-3xl border border-[#e1d8ca] bg-white p-5 sm:p-7">
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">
                    3. Story of Journey
                  </h2>
                  <p className="mt-1 text-xs text-[#827866]">
                    Ceritakan perjalanan kalian dari awal bertemu.
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={addStory}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#d7cbb7] px-3 py-2 text-xs font-semibold text-[#514940] transition hover:border-[#9b4e3f]"
                >
                  <Plus className="size-3.5" />
                  Tambah cerita
                </Button>
              </div>
              <div className="space-y-4">
                {stories.map((story, index) => (
                  <fieldset
                    key={story.id}
                    className="rounded-2xl border border-[#ece5d9] bg-[#fdfbf7] p-4"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <legend className="text-sm font-semibold text-[#49362f]">
                        Cerita {index + 1}
                      </legend>
                      {stories.length > 1 && (
                        <Button
                          type="button"
                          aria-label="Hapus cerita"
                          onClick={() =>
                            setStories((current) =>
                              current.filter((item) => item.id !== story.id),
                            )
                          }
                          className="rounded-full p-2 text-[#9b4e3f] hover:bg-[#f5e9e4]"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
                      <label className="block text-xs text-[#756e63]">
                        Judul momen
                        <Input
                          className={fieldClass}
                          value={story.title}
                          onChange={(e) =>
                            updateStory(story.id, "title", e.target.value)
                          }
                          placeholder="Contoh: Pertama kali bertemu"
                        />
                      </label>
                      <label className="block text-xs text-[#756e63]">
                        Tanggal (opsional)
                        <Input
                          type="date"
                          className={fieldClass}
                          value={story.date}
                          onChange={(e) =>
                            updateStory(story.id, "date", e.target.value)
                          }
                        />
                      </label>
                      <label className="block text-xs text-[#756e63] sm:col-span-2">
                        Cerita
                        <Textarea
                          className={`${fieldClass} min-h-20 resize-y`}
                          value={story.description}
                          onChange={(e) =>
                            updateStory(story.id, "description", e.target.value)
                          }
                          placeholder="Tuliskan kisah singkat momen ini..."
                        />
                      </label>
                    </div>
                  </fieldset>
                ))}
              </div>
            </section>

            <section className="rounded-3xl border border-[#e1d8ca] bg-white p-5 sm:p-7">
              <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">
                4. Galeri &amp; RSVP
              </h2>
              <label className="mt-4 block text-xs font-medium text-[#756e63]">
                Foto galeri (maksimal 8 foto, 5 MB per foto)
                <Input
                  type="file"
                  accept="image/*"
                  multiple
                  className="mt-2 block w-full cursor-pointer rounded-xl border border-dashed border-[#cfc5b5] bg-[#faf7f0] p-3 text-xs text-[#756e63] file:mr-3 file:rounded-full file:border-0 file:bg-[#efe6d7] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#49362f]"
                  onChange={(event) => handleGalleryChange(event.target.files)}
                />
              </label>
              {uploadError && (
                <p role="alert" className="mt-2 text-xs text-red-700">
                  {uploadError}
                </p>
              )}
              {gallery.length > 0 && (
                <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {gallery.map((photo) => (
                    <div
                      key={photo.id}
                      className="relative aspect-square overflow-hidden rounded-xl"
                    >
                      <Image
                        src={photo.src}
                        alt={photo.name}
                        fill
                        unoptimized
                        sizes="120px"
                        className="object-cover"
                      />
                      <Button
                        type="button"
                        aria-label={`Hapus ${photo.name}`}
                        onClick={() => removePhoto(photo)}
                        className="absolute right-1 top-1 rounded-full bg-white/90 p-1.5 text-[#9b4e3f]"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#ece5d9] bg-[#fdfbf7] p-4">
                  <Input
                    type="checkbox"
                    checked={rsvpEnabled}
                    onChange={(event) => setRsvpEnabled(event.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 appearance-auto rounded border-[#c7b9a5] p-0 accent-[#9b4e3f] shadow-none focus-visible:ring-2 focus-visible:ring-[#9b4e3f]"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-[#49362f]">
                      Aktifkan RSVP
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-[#827866]">
                      Tamu dapat mengisi nama atau nama samaran, memilih hadir atau tidak hadir, dan mengirim ucapan atau doa secara opsional.
                    </span>
                  </span>
                </label>
                <label className={`flex items-start gap-3 rounded-2xl border border-[#ece5d9] bg-[#fdfbf7] p-4 ${rsvpEnabled ? "cursor-not-allowed opacity-75" : "cursor-pointer"}`}>
                  <Input
                    type="checkbox"
                    checked={rsvpEnabled || wishesEnabled}
                    disabled={rsvpEnabled}
                    onChange={(event) => setWishesEnabled(event.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 appearance-auto rounded border-[#c7b9a5] p-0 accent-[#9b4e3f] shadow-none focus-visible:ring-2 focus-visible:ring-[#9b4e3f]"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-[#49362f]">
                      Tampilkan Ucapan &amp; Doa
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-[#827866]">
                      {rsvpEnabled
                        ? "Bagian ini otomatis tampil saat RSVP aktif agar ucapan tamu terlihat. Matikan RSVP untuk mengatur bagian ini secara terpisah."
                        : "Tampilkan bagian Ucapan & Doa meskipun RSVP tidak diaktifkan."}
                    </span>
                  </span>
                </label>
              </div>
            </section>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-6">
            <div className="rounded-3xl border border-[#ded4c2] bg-white p-4 shadow-sm">
              <div className="mb-4 flex items-center justify-between px-1">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9b4e3f]">
                    Preview langsung
                  </p>
                  <p className="mt-1 text-xs text-[#827866]">Tema {theme.name}</p>
                </div>
                <ImagePlus className="size-5 text-[#9b4e3f]" />
              </div>
              <div className="overflow-hidden rounded-[1.5rem] border border-[#ece5d9]">
                <InvitationTemplate invitation={previewInvitation} theme={template} preview embedded />
              </div>
              {coverPhoto && (
                <Button
                  type="button"
                  onClick={() => removePhoto(coverPhoto)}
                  className="mt-3 text-xs font-medium text-[#9b4e3f] underline"
                >
                  Gunakan kembali ilustrasi tema
                </Button>
              )}
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
