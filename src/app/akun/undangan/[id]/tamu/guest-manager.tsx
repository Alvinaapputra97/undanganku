"use client";

import { sessionFetch } from "@/lib/session-fetch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from "react";
import { formatDateTime } from "@/lib/date-format";
import { useRouter } from "next/navigation";
import { buildWeddingInvitationMessage, buildWhatsAppShareUrl } from "@/lib/whatsapp-share";
import SweetAlertNotice from "@/components/sweet-alert-notice";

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
type Rsvp = {
  id: string;
  guestName: string | null;
  status: "PENDING" | "ATTENDING" | "NOT_ATTENDING";
  message: string | null;
  confirmedAt: string | null;
  createdAt: string;
};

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
  rsvpEnabled,
  guestLimit,
  hasActivePlan,
  initialGuestCount,
  guestPage,
  guestPageCount,
  initialActiveTab,
  initialGuests,
  guestbookPage,
  guestbookPageCount,
  guestbookEntryCount,
  guestbookEntries,
  initialRsvps,
  rsvpPage,
  rsvpPageCount,
  rsvpCount,
}: {
  invitationId: string;
  slug: string;
  invitationTitle: string;
  isPublished: boolean;
  rsvpEnabled: boolean;
  guestLimit: number;
  hasActivePlan: boolean;
  initialGuestCount: number;
  guestPage: number;
  guestPageCount: number;
  initialActiveTab: "guestbook" | "invitation" | "rsvp";
  initialGuests: Guest[];
  guestbookPage: number;
  guestbookPageCount: number;
  guestbookEntryCount: number;
  guestbookEntries: GuestbookEntry[];
  initialRsvps: Rsvp[];
  rsvpPage: number;
  rsvpPageCount: number;
  rsvpCount: number;
}) {
  const router = useRouter();
  const [guests, setGuests] = useState(initialGuests);
  const [guestCount, setGuestCount] = useState(initialGuestCount);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [copiedGuestId, setCopiedGuestId] = useState<string | null>(null);
  const [guestbookQr, setGuestbookQr] = useState("");
  const [activeTab, setActiveTab] = useState<"guestbook" | "invitation" | "rsvp">(initialActiveTab);
  const origin = useSyncExternalStore(subscribeToOrigin, getOriginSnapshot, getServerOriginSnapshot);
  const remainingSlots = Math.max(0, guestLimit - guestCount);
  const guestbookPath = `/buku-tamu/${encodeURIComponent(slug)}`;
  const paginationHref = (tab: "guestbook" | "invitation" | "rsvp", targetPage: number) => {
    const params = new URLSearchParams();
    params.set("tab", tab);
    params.set("guestPage", String(tab === "invitation" ? targetPage : guestPage));
    params.set("guestbookPage", String(tab === "guestbook" ? targetPage : guestbookPage));
    params.set("rsvpPage", String(tab === "rsvp" ? targetPage : rsvpPage));
    return `?${params.toString()}`;
  };

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const tabs = ["rsvp", "guestbook", "invitation"] as const;
    const currentIndex = tabs.indexOf(activeTab);
    const nextTab = event.key === "Home"
      ? tabs[0]
      : event.key === "End"
        ? tabs[tabs.length - 1]
        : tabs[(currentIndex + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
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
      setGuestCount((current) => current + 1);
      form.reset();
      router.refresh();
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

  function shareInvitationWithGuest(guest: Guest) {
    const invitationUrl = new URL(
      `/undangan/${encodeURIComponent(slug)}?token=${encodeURIComponent(guest.token)}`,
      window.location.origin,
    ).toString();
    const message = buildWeddingInvitationMessage(invitationUrl, guest.name);
    window.location.assign(buildWhatsAppShareUrl(guest.phone, message));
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
      <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">Daftar tamu</h2><p className="text-xs text-[#827866]">{guestCount} dari {guestLimit || "—"} tamu</p></div>
          {hasActivePlan && <p className="mt-1 text-xs text-[#827866]">Sisa kuota paket: {remainingSlots} tamu</p>}
          {!hasActivePlan && <p className="mt-3 rounded-xl bg-[#fff9eb] p-3 text-xs text-[#766342]">Plan tidak aktif; penambahan tamu dinonaktifkan.</p>}
          <form onSubmit={addGuest} className="mt-4 space-y-3">
            <label className="block text-sm">Nama tamu<Input name="name" required minLength={2} maxLength={120} className={fieldClass} /></label>
            <label className="block text-sm">WhatsApp (opsional)<Input name="phone" type="tel" maxLength={30} className={fieldClass} /></label>
            <label className="block text-sm">Maksimal pendamping<Input name="maxCompanions" type="number" min={0} max={20} defaultValue={1} required className={fieldClass} /></label>
            {error && <SweetAlertNotice message={error} icon="error" />}
            <Button disabled={pending || !hasActivePlan || guestCount >= guestLimit} className="w-full rounded-full bg-[#9b4e3f] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">
              {pending ? "Menyimpan..." : guestCount >= guestLimit ? "Kuota tamu habis" : "Tambah tamu"}
            </Button>
          </form>
        </section>

        <section className="min-w-0">
          <div role="tablist" aria-label="Data tamu undangan" aria-orientation="horizontal" className="mb-4 flex overflow-x-auto border-b border-[#dfd5c4]">
            <button
              id="guest-tab-rsvp"
              type="button"
              role="tab"
              aria-selected={activeTab === "rsvp"}
              aria-controls="guest-panel-rsvp"
              tabIndex={activeTab === "rsvp" ? 0 : -1}
              onClick={() => setActiveTab("rsvp")}
              onKeyDown={handleTabKeyDown}
              className={`shrink-0 border-b-2 px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9b4e3f] ${activeTab === "rsvp" ? "border-[#9b4e3f] text-[#9b4e3f]" : "border-transparent text-[#827866] hover:text-[#514940]"}`}
            >
              RSVP ({rsvpCount})
            </button>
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
              Buku tamu ({guestbookEntryCount})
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
              Undangan personal ({guestCount})
            </button>
          </div>
          <div
            id="guest-panel-rsvp"
            role="tabpanel"
            aria-labelledby="guest-tab-rsvp"
            tabIndex={0}
            hidden={activeTab !== "rsvp"}
            className="focus-visible:outline-none"
          >
            <section className="rounded-3xl border border-[#dfd5c4] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">Konfirmasi kehadiran RSVP</h2>
                <span className="text-xs text-[#827866]">{rsvpCount} jawaban · 20 per halaman</span>
              </div>
              {!rsvpEnabled && <p className="mt-3 rounded-xl bg-[#fff9eb] p-3 text-sm text-[#766342]">Fitur RSVP sedang tidak aktif pada undangan ini.</p>}
              {rsvpCount === 0 ? (
                <p className="mt-3 text-sm text-[#756e63]">Belum ada jawaban RSVP yang masuk.</p>
              ) : (
                <div className="mt-3 overflow-x-auto rounded-xl border border-[#eee8de]">
                  <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                    <thead className="bg-[#f5efe5] text-xs uppercase tracking-wide text-[#756e63]">
                      <tr>
                        <th scope="col" className="px-4 py-3 font-semibold">Nama</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Kehadiran</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Pesan</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Waktu konfirmasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eee8de]">
                      {initialRsvps.map((rsvp) => (
                        <tr key={rsvp.id} className="align-top">
                          <th scope="row" className="px-4 py-3 font-semibold text-[#2d261f]">{rsvp.guestName || "Nama tidak tersedia"}</th>
                          <td className="px-4 py-3">
                            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${rsvp.status === "ATTENDING" ? "bg-[#e2ecdf] text-[#46613d]" : rsvp.status === "NOT_ATTENDING" ? "bg-[#fbe8e4] text-[#994b3c]" : "bg-[#eee8de] text-[#756e63]"}`}>
                              {rsvp.status === "ATTENDING" ? "Hadir" : rsvp.status === "NOT_ATTENDING" ? "Tidak hadir" : "Menunggu"}
                            </span>
                          </td>
                          <td className="whitespace-pre-line px-4 py-3 text-[#756e63]">{rsvp.message || "—"}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-[#827866]">
                            <time dateTime={rsvp.confirmedAt ?? rsvp.createdAt}>{formatDateTime(rsvp.confirmedAt ?? rsvp.createdAt)}</time>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {rsvpCount > 0 && (
                <Pagination
                  currentPage={rsvpPage}
                  pageCount={rsvpPageCount}
                  total={rsvpCount}
                  href={(page) => paginationHref("rsvp", page)}
                />
              )}
            </section>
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
              <span className="text-xs text-[#827866]">{guestbookEntryCount} entri</span>
            </div>
            {guestbookEntryCount === 0 ? (
              <p className="mt-3 text-sm text-[#756e63]">Belum ada yang mengisi buku tamu.</p>
            ) : (
              <div className="mt-3 overflow-x-auto rounded-xl border border-[#eee8de]">
                <table className="w-full min-w-[620px] border-collapse text-left text-sm">
                  <thead className="bg-[#f5efe5] text-xs uppercase tracking-wide text-[#756e63]">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-semibold">Nama</th>
                      <th scope="col" className="px-4 py-3 font-semibold">Alamat</th>
                      <th scope="col" className="px-4 py-3 font-semibold">Waktu isi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eee8de]">
                    {guestbookEntries.map((entry) => (
                      <tr key={entry.id} className="align-top">
                        <th scope="row" className="px-4 py-3 font-semibold text-[#2d261f]">{entry.name}</th>
                        <td className="whitespace-pre-line px-4 py-3 text-[#756e63]">{entry.address}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-[#827866]">
                          <time dateTime={entry.createdAt}>{formatDateTime(entry.createdAt)}</time>
                        </td>
                      </tr>
                    ))}
                    {guestbookEntries.length === 0 && (
                      <tr><td colSpan={3} className="px-4 py-8 text-center text-sm text-[#827866]">Tidak ada entri pada halaman ini.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
            {guestbookEntryCount > 0 && (
              <Pagination
                currentPage={guestbookPage}
                pageCount={guestbookPageCount}
                total={guestbookEntryCount}
                href={(page) => paginationHref("guestbook", page)}
              />
            )}
          </section>
          </div>
          <div
            id="guest-panel-invitation"
            role="tabpanel"
            aria-labelledby="guest-tab-invitation"
            tabIndex={0}
            hidden={activeTab !== "invitation"}
            className="focus-visible:outline-none"
          >
          {guestCount === 0 ? <p className="rounded-3xl border border-[#dfd5c4] bg-white p-7 text-sm text-[#756e63]">Belum ada tamu yang ditambahkan.</p> : (
            <div className="overflow-x-auto rounded-2xl border border-[#dfd5c4] bg-white">
              <table className="w-full min-w-[950px] border-collapse text-left text-sm">
                <thead className="bg-[#f5efe5] text-xs uppercase tracking-wide text-[#756e63]">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Tamu</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Pendamping</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Check-in</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Undangan personal</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eee8de]">
                  {guests.map((guest) => {
            const invitationUrl = `/undangan/${slug}?token=${encodeURIComponent(guest.token)}`;
            return (
              <tr key={guest.id} className="align-top">
                <th scope="row" className="px-4 py-4 font-semibold text-[#2d261f]">
                  {guest.name}
                  <p className="mt-1 text-xs font-normal text-[#827866]">{guest.phone || "Tanpa nomor telepon"}</p>
                </th>
                <td className="px-4 py-4 text-[#514940]">Maks. {guest.maxCompanions}</td>
                <td className="px-4 py-4">
                  {guest.checkIn ? (
                    <span className="text-xs font-medium text-[#46613d]">
                      {guest.checkIn.attendeeCount} orang
                      <time className="mt-1 block text-[#827866]" dateTime={guest.checkIn.checkedInAt}>{formatDateTime(guest.checkIn.checkedInAt)}</time>
                    </span>
                  ) : <span className="text-xs text-[#827866]">Belum check-in</span>}
                </td>
                <td className="max-w-64 px-4 py-4">
                  {isPublished
                    ? <a href={invitationUrl} target="_blank" rel="noreferrer" className="break-all text-xs text-[#9b4e3f] underline">{origin ? `${origin}${invitationUrl}` : invitationUrl}</a>
                    : <span className="text-xs text-[#827866]">Terbitkan undangan untuk mengaktifkan link.</span>}
                </td>
                <td className="px-4 py-4">
                  {isPublished && (
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" onClick={() => void copyInvitationLink(guest)} className="rounded-full border border-[#d7cbb7] px-3 py-1.5 text-xs font-semibold">
                        {copiedGuestId === guest.id ? "Tersalin" : "Salin link"}
                      </Button>
                      <Button type="button" onClick={() => void showQr(guest)} className="rounded-full border border-[#d7cbb7] px-3 py-1.5 text-xs font-semibold">Buat QR</Button>
                      <Button type="button" onClick={() => shareInvitationWithGuest(guest)} className="rounded-full bg-[#25d366] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1fb95a]">Kirim undangan WA</Button>
                    </div>
                  )}
                  {guest.qr && (
                    <div className="mt-2 flex items-center gap-2">
                      <Image src={guest.qr} alt={`QR undangan ${guest.name}`} width={80} height={80} unoptimized />
                      <a href={guest.qr} download={`undangan-${guest.name}.png`} className="text-xs font-semibold text-[#9b4e3f] underline">Unduh QR</a>
                    </div>
                  )}
                </td>
              </tr>
            );
                  })}
                  {guests.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-[#827866]">Tidak ada tamu pada halaman ini.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          {guestCount > 0 && (
            <Pagination
              currentPage={guestPage}
              pageCount={guestPageCount}
              total={guestCount}
              href={(page) => paginationHref("invitation", page)}
            />
          )}
          </div>
        </section>
      </div>
    </main>
  );
}

function Pagination({
  currentPage,
  pageCount,
  total,
  href,
}: {
  currentPage: number;
  pageCount: number;
  total: number;
  href: (page: number) => string;
}) {
  return (
    <footer className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#eee8de] py-3 text-xs text-[#756e63]">
      <span>{total} data · Halaman {currentPage} dari {pageCount}</span>
      <div className="flex gap-2">
        {currentPage > 1 && <Link href={href(currentPage - 1)} className="rounded-full border border-[#d7cbb7] px-3 py-1.5">Sebelumnya</Link>}
        {currentPage < pageCount && <Link href={href(currentPage + 1)} className="rounded-full border border-[#d7cbb7] px-3 py-1.5">Berikutnya</Link>}
      </div>
    </footer>
  );
}
