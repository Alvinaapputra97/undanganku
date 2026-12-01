"use client";

import { sessionFetch } from "@/lib/session-fetch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Image from "next/image";
import QRCode from "qrcode";
import { useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from "react";
import { formatDateTime } from "@/lib/date-format";

type Guest = {
  id: string;
  name: string;
  phone: string | null;
  token: string;
  maxCompanions: number;
  checkIn: { attendeeCount: number; checkedInAt: string } | null;
  qr?: string;
};

type GuestbookEntry = { id: string; name: string; address: string; createdAt: string };

const fieldClass = "mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#9b4e3f]";

function subscribeToOrigin() {
  return () => {};
}

function getOriginSnapshot() {
  return window.location.origin;
}

function getServerOriginSnapshot() {
  return "";
}

export default function GuestManager({
  invitationId,
  slug,
  invitationTitle,
  isPublished,
  guestLimit,
  hasActivePlan,
  initialGuests,
  guestbookEntries,
}: {
  invitationId: string;
  slug: string;
  invitationTitle: string;
  isPublished: boolean;
  guestLimit: number;
  hasActivePlan: boolean;
  initialGuests: Guest[];
  guestbookEntries: GuestbookEntry[];
}) {
  const [guests, setGuests] = useState(initialGuests);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [copiedGuestId, setCopiedGuestId] = useState<string | null>(null);
  const [guestbookQr, setGuestbookQr] = useState("");
  const [activeTab, setActiveTab] = useState<"guestbook" | "invitation">("guestbook");
  const origin = useSyncExternalStore(subscribeToOrigin, getOriginSnapshot, getServerOriginSnapshot);
  const remainingSlots = Math.max(0, guestLimit - guests.length);
  const guestbookPath = `/buku-tamu/${encodeURIComponent(slug)}`;

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const nextTab = event.key === "Home"
      ? "guestbook"
      : event.key === "End"
        ? "invitation"
        : activeTab === "guestbook"
          ? "invitation"
          : "guestbook";
    setActiveTab(nextTab);
    document.getElementById(`guest-tab-${nextTab}`)?.focus();
  }

  async function showGuestbookQr() {
    setError("");
    try {
      const qr = await QRCode.toDataURL(`${window.location.origin}${guestbookPath}`, {
        width: 320,
        margin: 1,
        errorCorrectionLevel: "M",
      });
      setGuestbookQr(qr);
    } catch (qrError) {
      setError(qrError instanceof Error ? qrError.message : "QR buku tamu tidak dapat dibuat.");
    }
  }

  async function copyGuestbookLink() {
    setError("");
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${guestbookPath}`);
    } catch (copyError) {
      setError(copyError instanceof Error ? copyError.message : "Link buku tamu gagal disalin.");
    }
  }

  async function addGuest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = event.currentTarget;
    const values = new FormData(form);
    try {
      const response = await sessionFetch(`/api/account/invitations/${invitationId}/guests`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: values.get("name"),
          phone: values.get("phone"),
          maxCompanions: values.get("maxCompanions"),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Tamu gagal ditambahkan.");
      setGuests((current) => [...current, result.guest as Guest]);
      form.reset();
    } catch (addError) {
      setError(addError instanceof Error ? addError.message : "Tamu gagal ditambahkan.");
    } finally {
      setPending(false);
    }
  }

  async function showQr(guest: Guest) {
    setError("");
    const href = `${window.location.origin}/undangan/${slug}?token=${encodeURIComponent(guest.token)}`;
    try {
      const qr = await QRCode.toDataURL(href, { width: 280, margin: 1, errorCorrectionLevel: "M" });
      setGuests((current) => current.map((item) => item.id === guest.id ? { ...item, qr } : item));
    } catch (qrError) {
      setError(qrError instanceof Error ? qrError.message : "QR tidak dapat dibuat.");
    }
  }

  async function copyInvitationLink(guest: Guest) {
    setError("");
    const url = `${window.location.origin}/undangan/${slug}?token=${encodeURIComponent(guest.token)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedGuestId(guest.id);
    } catch (copyError) {
      setError(copyError instanceof Error ? copyError.message : "Link undangan gagal disalin.");
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <header className="mb-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Tamu undangan</p>
            <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Link pribadi &amp; buku tamu</h1>
          </div>
        </div>
        <p className="mt-2 text-sm text-[#756e63]">Tautan dan QR tamu hanya membuka undangan dalam mode lihat. Check-in, bila diperlukan, memakai QR terpisah dari buku tamu admin.</p>
        {!isPublished && <p className="mt-3 rounded-xl bg-[#fff9eb] p-3 text-sm text-[#766342]">Terbitkan undangan terlebih dahulu agar tautan dan QR tamu dapat dibuka.</p>}
      </header>
      <div className="grid gap-6 lg:grid-cols-[minmax(280px,380px)_1fr]">
        <section className="h-fit rounded-3xl border border-[#dfd5c4] bg-white p-6">
          <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">Daftar tamu</h2><p className="text-xs text-[#827866]">{guests.length} dari {guestLimit || "—"} tamu</p></div>
          {hasActivePlan && <p className="mt-1 text-xs text-[#827866]">Sisa kuota paket: {remainingSlots} tamu</p>}
          {!hasActivePlan && <p className="mt-3 rounded-xl bg-[#fff9eb] p-3 text-xs text-[#766342]">Plan tidak aktif; penambahan tamu dinonaktifkan.</p>}
          <form onSubmit={addGuest} className="mt-4 space-y-3">
            <label className="block text-sm">Nama tamu<Input name="name" required minLength={2} maxLength={120} className={fieldClass} /></label>
            <label className="block text-sm">WhatsApp (opsional)<Input name="phone" type="tel" maxLength={30} className={fieldClass} /></label>
            <label className="block text-sm">Maksimal pendamping<Input name="maxCompanions" type="number" min={0} max={20} defaultValue={1} required className={fieldClass} /></label>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <Button disabled={pending || !hasActivePlan || guests.length >= guestLimit} className="w-full rounded-full bg-[#9b4e3f] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">
              {pending ? "Menyimpan..." : guests.length >= guestLimit ? "Kuota tamu habis" : "Tambah tamu"}
            </Button>
          </form>
        </section>

        <section className="min-w-0">
          <div role="tablist" aria-label="Data tamu undangan" aria-orientation="horizontal" className="mb-4 flex overflow-x-auto border-b border-[#dfd5c4]">
            <button
              id="guest-tab-guestbook"
              type="button"
              role="tab"
              aria-selected={activeTab === "guestbook"}
              aria-controls="guest-panel-guestbook"
              tabIndex={activeTab === "guestbook" ? 0 : -1}
              onClick={() => setActiveTab("guestbook")}
              onKeyDown={handleTabKeyDown}
              className={`shrink-0 border-b-2 px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9b4e3f] ${activeTab === "guestbook" ? "border-[#9b4e3f] text-[#9b4e3f]" : "border-transparent text-[#827866] hover:text-[#514940]"}`}
            >
              Buku tamu ({guestbookEntries.length})
            </button>
            <button
              id="guest-tab-invitation"
              type="button"
              role="tab"
              aria-selected={activeTab === "invitation"}
              aria-controls="guest-panel-invitation"
              tabIndex={activeTab === "invitation" ? 0 : -1}
              onClick={() => setActiveTab("invitation")}
              onKeyDown={handleTabKeyDown}
              className={`shrink-0 border-b-2 px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9b4e3f] ${activeTab === "invitation" ? "border-[#9b4e3f] text-[#9b4e3f]" : "border-transparent text-[#827866] hover:text-[#514940]"}`}
            >
              Undangan personal ({guests.length})
            </button>
          </div>
          <div
            id="guest-panel-guestbook"
            role="tabpanel"
            aria-labelledby="guest-tab-guestbook"
            tabIndex={0}
            hidden={activeTab !== "guestbook"}
            className="space-y-3 focus-visible:outline-none"
          >
          <section className="rounded-3xl border border-[#dfd5c4] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">QR buku tamu · {invitationTitle}</h2>
                <p className="mt-1 text-sm text-[#756e63]">Bagikan QR ini agar setiap tamu dapat mencatat nama dan alamatnya.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" disabled={!isPublished} onClick={() => void copyGuestbookLink()} className="rounded-full border border-[#d7cbb7] px-4 py-2 text-sm font-semibold disabled:opacity-50">Salin link</Button>
                <Button type="button" disabled={!isPublished} onClick={() => void showGuestbookQr()} className="rounded-full border border-[#d7cbb7] px-4 py-2 text-sm font-semibold disabled:opacity-50">Buat QR</Button>
              </div>
            </div>
            {isPublished && <a href={guestbookPath} target="_blank" rel="noreferrer" className="mt-3 block break-all text-sm text-[#9b4e3f] underline">{origin ? `${origin}${guestbookPath}` : guestbookPath}</a>}
            {!isPublished && <p className="mt-3 text-xs text-[#827866]">Terbitkan undangan untuk mengaktifkan QR buku tamu.</p>}
            {guestbookQr && <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#eee8de] pt-3"><Image src={guestbookQr} alt={`QR buku tamu ${invitationTitle}`} width={160} height={160} unoptimized /><a href={guestbookQr} download={`buku-tamu-${slug}.png`} className="text-sm font-semibold text-[#9b4e3f] underline">Unduh QR buku tamu</a></div>}
          </section>
          <section className="rounded-3xl border border-[#dfd5c4] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Nama &amp; alamat dari QR</h2>
              <span className="text-xs text-[#827866]">{guestbookEntries.length} entri terbaru</span>
            </div>
            {guestbookEntries.length === 0 ? (
              <p className="mt-3 text-sm text-[#756e63]">Belum ada yang mengisi buku tamu.</p>
            ) : (
              <div className="mt-3 divide-y divide-[#eee8de]">
                {guestbookEntries.map((entry) => (
                  <article key={entry.id} className="py-3 first:pt-0 last:pb-0">
                    <h3 className="text-sm font-semibold">{entry.name}</h3>
                    <p className="mt-1 whitespace-pre-line text-sm text-[#756e63]">{entry.address}</p>
                    <time className="mt-1 block text-xs text-[#827866]" dateTime={entry.createdAt}>{formatDateTime(entry.createdAt)}</time>
                  </article>
                ))}
              </div>
            )}
          </section>
          </div>
          <div
            id="guest-panel-invitation"
            role="tabpanel"
            aria-labelledby="guest-tab-invitation"
            tabIndex={0}
            hidden={activeTab !== "invitation"}
            className="space-y-3 focus-visible:outline-none"
          >
          {guests.length === 0 ? <p className="rounded-3xl border border-[#dfd5c4] bg-white p-7 text-sm text-[#756e63]">Belum ada tamu yang ditambahkan.</p> : guests.map((guest) => {
            const invitationUrl = `/undangan/${slug}?token=${encodeURIComponent(guest.token)}`;
            return (
              <article key={guest.id} className="rounded-3xl border border-[#dfd5c4] bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><h2 className="font-semibold">{guest.name}</h2><p className="mt-1 text-xs text-[#827866]">{guest.phone || "Tanpa nomor telepon"} · Maks. {guest.maxCompanions} pendamping</p></div>
                  {isPublished && (
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" onClick={() => void copyInvitationLink(guest)} className="rounded-full border border-[#d7cbb7] px-4 py-2 text-sm font-semibold">
                        {copiedGuestId === guest.id ? "Link tersalin" : "Salin link"}
                      </Button>
                      <Button type="button" onClick={() => void showQr(guest)} className="rounded-full border border-[#d7cbb7] px-4 py-2 text-sm font-semibold">Buat QR view</Button>
                    </div>
                  )}
                </div>
                {isPublished && <a href={invitationUrl} target="_blank" rel="noreferrer" className="mt-3 block break-all text-sm text-[#9b4e3f] underline">{origin ? `${origin}${invitationUrl}` : invitationUrl}</a>}
                {guest.checkIn && <p className="mt-2 text-sm text-[#46613d]">Check-in {guest.checkIn.attendeeCount} orang · {formatDateTime(guest.checkIn.checkedInAt)}</p>}
                {guest.qr && <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#eee8de] pt-3"><Image src={guest.qr} alt={`QR undangan ${guest.name}`} width={140} height={140} unoptimized /><a href={guest.qr} download={`undangan-${guest.name}.png`} className="text-sm font-semibold text-[#9b4e3f] underline">Unduh QR</a></div>}
              </article>
            );
          })}
          </div>
        </section>
      </div>
    </main>
  );
}
