"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

type ThemeOption = { id: string; name: string };
type EventDraft = {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  venueName: string;
  address: string;
  mapsUrl: string;
};
type StoryDraft = { id: string; title: string; date: string; description: string };
type PhotoDraft = { id: string; url: string };
type GiftDraft = { id: string; bankName: string; accountName: string; accountNumber: string };
type InvitationData = {
  id: string;
  slug: string;
  title: string;
  status: string;
  themeId: string | null;
  brideName: string | null;
  brideFather: string | null;
  brideMother: string | null;
  groomName: string | null;
  groomFather: string | null;
  groomMother: string | null;
  description: string | null;
  openingMessage: string | null;
  loveStory: string | null;
  coverPhotoUrl: string | null;
  musicUrl: string | null;
  rsvpEnabled: boolean;
  wishesEnabled: boolean;
  events: { id: string; name: string; startsAt: string; endsAt: string | null; venueName: string | null; address: string | null; mapsUrl: string | null }[];
  photos: { id: string; url: string }[];
  stories: { id: string; title: string; description: string; date: string | null }[];
  gifts: { id: string; bankName: string | null; accountName: string | null; accountNumber: string | null }[];
};

const fieldClass = "mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#9b4e3f]";
const jakartaOffset = 7 * 60 * 60 * 1000;

function toJakartaInput(value: string | null) {
  return value ? new Date(new Date(value).getTime() + jakartaOffset).toISOString().slice(0, 16) : "";
}

function toJakartaDate(value: string | null) {
  return value ? new Date(new Date(value).getTime() + jakartaOffset).toISOString().slice(0, 10) : "";
}

function toIso(value: string) {
  return value ? new Date(`${value}:00+07:00`).toISOString() : null;
}

export default function InvitationEditor({
  invitation,
  themes,
}: {
  invitation: InvitationData;
  themes: ThemeOption[];
}) {
  const [title, setTitle] = useState(invitation.title);
  const [themeId, setThemeId] = useState(invitation.themeId ?? themes[0]?.id ?? "");
  const [brideName, setBrideName] = useState(invitation.brideName ?? "");
  const [brideFather, setBrideFather] = useState(invitation.brideFather ?? "");
  const [brideMother, setBrideMother] = useState(invitation.brideMother ?? "");
  const [groomName, setGroomName] = useState(invitation.groomName ?? "");
  const [groomFather, setGroomFather] = useState(invitation.groomFather ?? "");
  const [groomMother, setGroomMother] = useState(invitation.groomMother ?? "");
  const [description, setDescription] = useState(invitation.description ?? "");
  const [openingMessage, setOpeningMessage] = useState(invitation.openingMessage ?? "");
  const [loveStory, setLoveStory] = useState(invitation.loveStory ?? "");
  const [coverPhotoUrl, setCoverPhotoUrl] = useState(invitation.coverPhotoUrl ?? "");
  const [musicUrl, setMusicUrl] = useState(invitation.musicUrl ?? "");
  const [gifts, setGifts] = useState<GiftDraft[]>(invitation.gifts.map((gift) => ({
    ...gift,
    bankName: gift.bankName ?? "",
    accountName: gift.accountName ?? "",
    accountNumber: gift.accountNumber ?? "",
  })));
  const [photos, setPhotos] = useState<PhotoDraft[]>(invitation.photos.map((photo) => ({ ...photo })));
  const [events, setEvents] = useState<EventDraft[]>(invitation.events.map((event) => ({
    ...event,
    startsAt: toJakartaInput(event.startsAt),
    endsAt: toJakartaInput(event.endsAt),
    venueName: event.venueName ?? "",
    address: event.address ?? "",
    mapsUrl: event.mapsUrl ?? "",
  })));
  const [stories, setStories] = useState<StoryDraft[]>(invitation.stories.map((story) => ({
    ...story,
    date: toJakartaDate(story.date),
  })));
  const [rsvpEnabled, setRsvpEnabled] = useState(invitation.rsvpEnabled);
  const [wishesEnabled, setWishesEnabled] = useState(invitation.wishesEnabled);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function updateEvent(id: string, field: keyof EventDraft, value: string) {
    setEvents((current) => current.map((event) => event.id === id ? { ...event, [field]: value } : event));
  }

  async function uploadFile(file: File) {
    const formData = new FormData();
    formData.set("file", file);
    const response = await fetch(`/api/account/invitations/${invitation.id}/image`, {
      method: "POST",
      body: formData,
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "Foto gagal diunggah.");
    return result.url as string;
  }

  async function uploadCover(file?: File) {
    if (!file) return;
    setError("");
    setPending(true);
    try {
      setCoverPhotoUrl(await uploadFile(file));
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Foto cover gagal diunggah.");
    } finally {
      setPending(false);
    }
  }

  async function uploadGallery(files: FileList | null) {
    if (!files?.length) return;
    const selected = Array.from(files);
    if (photos.length + selected.length > 8) {
      setError("Galeri maksimal 8 foto.");
      return;
    }
    setError("");
    setPending(true);
    try {
      const uploaded: PhotoDraft[] = [];
      for (const file of selected) {
        uploaded.push({ id: crypto.randomUUID(), url: await uploadFile(file) });
      }
      setPhotos((current) => [...current, ...uploaded]);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Foto galeri gagal diunggah.");
    } finally {
      setPending(false);
    }
  }

  async function saveDraft() {
    setError("");
    setNotice("");
    if (!themeId) {
      setError("Pilih tema terlebih dahulu.");
      return false;
    }
    if (events.some((event) => event.name && !event.startsAt)) {
      setError("Isi waktu mulai untuk setiap acara.");
      return false;
    }
    setPending(true);
    try {
      const response = await fetch(`/api/account/invitations/${invitation.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title,
          themeId,
          brideName,
          brideFather,
          brideMother,
          groomName,
          groomFather,
          groomMother,
          description,
          openingMessage,
          loveStory,
          coverPhotoUrl: coverPhotoUrl || null,
          musicUrl: musicUrl || null,
          photos: photos.map((photo) => photo.url),
          events: events.filter((event) => event.name && event.startsAt).map((event) => ({
            name: event.name,
            startsAt: toIso(event.startsAt),
            endsAt: toIso(event.endsAt),
            venueName: event.venueName,
            address: event.address,
            mapsUrl: event.mapsUrl,
          })),
          stories: stories.filter((story) => story.title).map((story) => ({
            title: story.title,
            description: story.description,
            date: story.date ? new Date(`${story.date}T00:00:00+07:00`).toISOString() : null,
          })),
          gifts: gifts.map(({ bankName, accountName, accountNumber }) => ({ bankName, accountName, accountNumber })),
          rsvpEnabled,
          wishesEnabled,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Pengaturan gagal disimpan.");
      setNotice("Pengaturan berhasil disimpan.");
      return true;
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Pengaturan gagal disimpan.");
      return false;
    } finally {
      setPending(false);
    }
  }

  async function publishInvitation() {
    if (!(await saveDraft())) return;
    setPending(true);
    try {
      const response = await fetch(`/api/account/invitations/${invitation.id}/publish`, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Undangan gagal diterbitkan.");
      setNotice(`Undangan tayang: ${window.location.origin}${result.url}`);
    } catch (publishError) {
      setError(publishError instanceof Error ? publishError.message : "Undangan gagal diterbitkan.");
    } finally {
      setPending(false);
    }
  }

  const selectedTheme = themes.find((theme) => theme.id === themeId);

  return (
    <main className="min-h-screen bg-[#f8f4ec] px-4 pb-14 sm:px-6">
      <header className="mx-auto flex max-w-7xl items-center justify-between gap-3 py-5">
        <Link href="/akun" className="text-sm font-medium text-[#514940] hover:text-[#9b4e3f]">← Kembali ke akun</Link>
        <Link href={`/akun/undangan/${invitation.id}/tamu`} className="rounded-full border border-[#d7cbb7] bg-white px-4 py-2 text-sm font-semibold">Kelola tamu</Link>
      </header>
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Pengaturan undangan</p>
        <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Atur detail acara</h1>
        <p className="mt-2 text-sm text-[#756e63]">Simpan sebagai draft kapan saja. Setelah diterbitkan, tamu hanya bisa melihat halaman undangan.</p>
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="mt-4 break-all rounded-xl bg-green-50 p-3 text-sm text-green-800">{notice}</p>}

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
          <div className="space-y-5">
            <section className="rounded-3xl border border-[#dfd5c4] bg-white p-5 sm:p-7">
              <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">Tema &amp; pasangan</h2>
              <label className="mt-4 block text-sm">Judul acara<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} required className={fieldClass} /></label>
              <label className="mt-3 block text-sm">Tema<select value={themeId} onChange={(event) => setThemeId(event.target.value)} className={fieldClass}>{themes.map((theme) => <option key={theme.id} value={theme.id}>{theme.name}</option>)}</select></label>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <fieldset className="space-y-3 rounded-2xl bg-[#fdfbf7] p-4">
                  <legend className="font-semibold">Mempelai wanita</legend>
                  <label className="block text-sm">Nama<input value={brideName} onChange={(event) => setBrideName(event.target.value)} maxLength={120} className={fieldClass} /></label>
                  <label className="block text-sm">Nama ayah<input value={brideFather} onChange={(event) => setBrideFather(event.target.value)} maxLength={120} className={fieldClass} /></label>
                  <label className="block text-sm">Nama ibu<input value={brideMother} onChange={(event) => setBrideMother(event.target.value)} maxLength={120} className={fieldClass} /></label>
                </fieldset>
                <fieldset className="space-y-3 rounded-2xl bg-[#fdfbf7] p-4">
                  <legend className="font-semibold">Mempelai pria</legend>
                  <label className="block text-sm">Nama<input value={groomName} onChange={(event) => setGroomName(event.target.value)} maxLength={120} className={fieldClass} /></label>
                  <label className="block text-sm">Nama ayah<input value={groomFather} onChange={(event) => setGroomFather(event.target.value)} maxLength={120} className={fieldClass} /></label>
                  <label className="block text-sm">Nama ibu<input value={groomMother} onChange={(event) => setGroomMother(event.target.value)} maxLength={120} className={fieldClass} /></label>
                </fieldset>
              </div>
              <label className="mt-4 block text-sm">Foto cover (JPG, PNG, WebP · maks. 5 MB)
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => uploadCover(event.target.files?.[0])} className={`${fieldClass} file:mr-3 file:rounded-full file:border-0 file:bg-[#f1e8d8] file:px-3 file:py-1.5`} />
              </label>
              {coverPhotoUrl && <div className="relative mt-3 aspect-[2/1] overflow-hidden rounded-2xl"><Image src={coverPhotoUrl} alt="Foto cover undangan" fill unoptimized className="object-cover" /></div>}
              <label className="mt-4 block text-sm">Musik saat undangan dibuka (URL audio MP3/OGG)
                <input type="url" value={musicUrl} onChange={(event) => setMusicUrl(event.target.value)} maxLength={2048} placeholder="https://domain-anda.com/musik.mp3" className={fieldClass} />
              </label>
              <p className="mt-1 text-xs text-[#827866]">Musik mulai setelah tamu menekan tombol buka undangan, mengikuti aturan autoplay browser.</p>
            </section>

            <section className="rounded-3xl border border-[#dfd5c4] bg-white p-5 sm:p-7">
              <div className="flex items-center justify-between gap-3"><h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">Acara &amp; lokasi</h2><button type="button" disabled={events.length >= 4} onClick={() => setEvents((current) => [...current, { id: crypto.randomUUID(), name: "Resepsi", startsAt: "", endsAt: "", venueName: "", address: "", mapsUrl: "" }])} className="rounded-full border border-[#d7cbb7] px-3 py-2 text-xs font-semibold disabled:opacity-50">Tambah acara</button></div>
              <div className="mt-4 space-y-4">
                {events.map((event, index) => (
                  <fieldset key={event.id} className="rounded-2xl border border-[#ece5d9] bg-[#fdfbf7] p-4">
                    <div className="mb-3 flex items-center justify-between"><legend className="font-semibold">Acara {index + 1}</legend>{events.length > 1 && <button type="button" onClick={() => setEvents((current) => current.filter((item) => item.id !== event.id))} className="text-xs text-red-700">Hapus</button>}</div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-sm">Nama acara<input value={event.name} onChange={(e) => updateEvent(event.id, "name", e.target.value)} maxLength={80} className={fieldClass} /></label>
                      <label className="text-sm">Waktu mulai<input type="datetime-local" value={event.startsAt} onChange={(e) => updateEvent(event.id, "startsAt", e.target.value)} className={fieldClass} /></label>
                      <label className="text-sm">Waktu selesai<input type="datetime-local" value={event.endsAt} onChange={(e) => updateEvent(event.id, "endsAt", e.target.value)} className={fieldClass} /></label>
                      <label className="text-sm">Gedung / lokasi<input value={event.venueName} onChange={(e) => updateEvent(event.id, "venueName", e.target.value)} maxLength={160} className={fieldClass} /></label>
                      <label className="text-sm sm:col-span-2">Alamat<textarea value={event.address} onChange={(e) => updateEvent(event.id, "address", e.target.value)} maxLength={500} rows={2} className={fieldClass} /></label>
                      <label className="text-sm sm:col-span-2">Google Maps URL<input type="url" value={event.mapsUrl} onChange={(e) => updateEvent(event.id, "mapsUrl", e.target.value)} placeholder="https://maps.google.com/..." className={fieldClass} /></label>
                    </div>
                  </fieldset>
                ))}
              </div>
            </section>

            <section className="rounded-3xl border border-[#dfd5c4] bg-white p-5 sm:p-7">
              <div className="flex items-center justify-between gap-3"><h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">Cerita &amp; foto</h2><button type="button" disabled={stories.length >= 20} onClick={() => setStories((current) => [...current, { id: crypto.randomUUID(), title: "", date: "", description: "" }])} className="rounded-full border border-[#d7cbb7] px-3 py-2 text-xs font-semibold disabled:opacity-50">Tambah cerita</button></div>
              <label className="mt-4 block text-sm">Deskripsi undangan<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} rows={3} className={fieldClass} /></label>
              <label className="mt-3 block text-sm">Kata pengantar sebelum undangan dibuka<textarea value={openingMessage} onChange={(event) => setOpeningMessage(event.target.value)} maxLength={2000} rows={3} placeholder="Contoh: Dengan penuh rasa syukur, kami mengundang Anda untuk hadir di hari bahagia kami." className={fieldClass} /></label>
              <label className="mt-3 block text-sm">Story of Journey<textarea value={loveStory} onChange={(event) => setLoveStory(event.target.value)} maxLength={5000} rows={4} className={fieldClass} /></label>
              <div className="mt-4 space-y-3">
                {stories.map((story, index) => (
                  <fieldset key={story.id} className="grid gap-3 rounded-2xl bg-[#fdfbf7] p-4 sm:grid-cols-[1fr_180px]">
                    <legend className="font-semibold">Momen {index + 1}</legend>
                    {stories.length > 1 && <button type="button" onClick={() => setStories((current) => current.filter((item) => item.id !== story.id))} className="text-left text-xs text-red-700 sm:text-right">Hapus</button>}
                    <label className="text-sm">Judul<input value={story.title} onChange={(event) => setStories((current) => current.map((item) => item.id === story.id ? { ...item, title: event.target.value } : item))} maxLength={120} className={fieldClass} /></label>
                    <label className="text-sm">Tanggal<input type="date" value={story.date} onChange={(event) => setStories((current) => current.map((item) => item.id === story.id ? { ...item, date: event.target.value } : item))} className={fieldClass} /></label>
                    <label className="text-sm sm:col-span-2">Cerita<textarea value={story.description} onChange={(event) => setStories((current) => current.map((item) => item.id === story.id ? { ...item, description: event.target.value } : item))} maxLength={1500} rows={2} className={fieldClass} /></label>
                  </fieldset>
                ))}
              </div>
              <label className="mt-5 block text-sm">Foto galeri (maks. 8 foto)
                <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={(event) => uploadGallery(event.target.files)} className={`${fieldClass} file:mr-3 file:rounded-full file:border-0 file:bg-[#f1e8d8] file:px-3 file:py-1.5`} />
              </label>
              {photos.length > 0 && <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">{photos.map((photo) => <div key={photo.id} className="relative aspect-square overflow-hidden rounded-xl"><Image src={photo.url} alt="Foto galeri undangan" fill unoptimized className="object-cover" /><button type="button" onClick={() => setPhotos((current) => current.filter((item) => item.id !== photo.id))} className="absolute right-1 top-1 rounded-full bg-white px-2 py-1 text-xs text-red-700">Hapus</button></div>)}</div>}
            </section>

            <section className="rounded-3xl border border-[#dfd5c4] bg-white p-5 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">Hadiah &amp; rekening</h2>
                  <p className="mt-1 text-xs text-[#827866]">Tambahkan sampai 10 rekening. Tamu akan melihat semua rekening yang diisi.</p>
                </div>
                <button type="button" disabled={gifts.length >= 10} onClick={() => setGifts((current) => [...current, { id: crypto.randomUUID(), bankName: "", accountName: "", accountNumber: "" }])} className="shrink-0 rounded-full border border-[#d7cbb7] px-3 py-2 text-xs font-semibold disabled:opacity-50">Tambah rekening</button>
              </div>
              {gifts.length === 0 && <p className="mt-4 text-sm text-[#827866]">Belum ada rekening ditambahkan.</p>}
              <div className="mt-4 space-y-3">
                {gifts.map((gift, index) => (
                  <fieldset key={gift.id} className="rounded-2xl border border-[#ece5d9] bg-[#fdfbf7] p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <legend className="font-semibold">Rekening {index + 1}</legend>
                      <button type="button" onClick={() => setGifts((current) => current.filter((item) => item.id !== gift.id))} className="text-xs text-red-700">Hapus</button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-sm">Nama bank<input value={gift.bankName} onChange={(event) => setGifts((current) => current.map((item) => item.id === gift.id ? { ...item, bankName: event.target.value } : item))} maxLength={80} className={fieldClass} /></label>
                      <label className="text-sm">Nama pemilik rekening<input value={gift.accountName} onChange={(event) => setGifts((current) => current.map((item) => item.id === gift.id ? { ...item, accountName: event.target.value } : item))} maxLength={120} className={fieldClass} /></label>
                      <label className="text-sm sm:col-span-2">Nomor rekening<input value={gift.accountNumber} onChange={(event) => setGifts((current) => current.map((item) => item.id === gift.id ? { ...item, accountNumber: event.target.value } : item))} maxLength={80} className={fieldClass} /></label>
                    </div>
                  </fieldset>
                ))}
              </div>
            </section>

            <section className="grid gap-3 rounded-3xl border border-[#dfd5c4] bg-white p-5 sm:grid-cols-2">
              <label className="flex items-start gap-3"><input type="checkbox" checked={rsvpEnabled} onChange={(event) => setRsvpEnabled(event.target.checked)} className="mt-1 accent-[#9b4e3f]" /><span><strong className="block text-sm">RSVP aktif</strong><span className="text-xs text-[#827866]">Catatan: formulir RSVP tamu akan tersedia pada fase berikutnya.</span></span></label>
              <label className="flex items-start gap-3"><input type="checkbox" checked={wishesEnabled} onChange={(event) => setWishesEnabled(event.target.checked)} className="mt-1 accent-[#9b4e3f]" /><span><strong className="block text-sm">Ucapan aktif</strong><span className="text-xs text-[#827866]">Pengaturan tersimpan untuk undangan.</span></span></label>
            </section>
          </div>

          <aside className="h-fit space-y-4 lg:sticky lg:top-6">
            <section className="rounded-3xl border border-[#dfd5c4] bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#9b4e3f]">Tamu akan melihat</p>
              <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-2xl font-semibold">{brideName || "Mempelai wanita"} &amp; {groomName || "Mempelai pria"}</h2>
              <p className="mt-1 text-sm text-[#827866]">{selectedTheme?.name ?? "Tema belum dipilih"}</p>
              <p className="mt-3 text-sm text-[#756e63]">{title}</p>
              {invitation.status === "PUBLISHED" && <Link href={`/undangan/${invitation.slug}`} target="_blank" className="mt-4 block text-sm font-semibold text-[#9b4e3f] underline">Buka halaman publik</Link>}
            </section>
            <button type="button" onClick={saveDraft} disabled={pending} className="w-full rounded-full border border-[#d7cbb7] bg-white px-5 py-3 text-sm font-semibold disabled:opacity-60">{pending ? "Menyimpan..." : "Simpan pengaturan"}</button>
            <button type="button" onClick={publishInvitation} disabled={pending} className="w-full rounded-full bg-[#9b4e3f] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Memproses..." : invitation.status === "PUBLISHED" ? "Simpan & perbarui tautan" : "Terbitkan undangan"}</button>
          </aside>
        </div>
      </div>
    </main>
  );
}
