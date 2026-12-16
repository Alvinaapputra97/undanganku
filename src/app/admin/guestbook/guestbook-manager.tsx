"use client";

import { sessionFetch } from "@/lib/session-fetch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import Image from "next/image";
import QRCode from "qrcode";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { formatDateTime } from "@/lib/date-format";
import { buildWhatsAppShareUrl } from "@/lib/whatsapp-share";
import { confirmAction, showToast } from "@/lib/sweet-alert";
import SweetAlertNotice from "@/components/sweet-alert-notice";
import AdminDeleteButton from "../admin-delete-button";

type Invitation = {
  id: string;
  title: string;
  slug: string;
  status?: string;
  owner?: { name: string; email: string } | null;
};
type Guest = {
  id: string;
  name: string;
  phone: string | null;
  token: string;
  maxCompanions: number;
  archived: boolean;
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

export default function GuestbookManager({
  initialInvitations,
  initialInvitationId,
  initialGuests,
  initialGuestCount,
  initialGuestPage,
  initialGuestPageCount,
  initialCheckedInCount,
  initialAttendeeCount,
  initialGuestbookEntries,
  initialGuestbookEntryCount,
  initialGuestbookPage,
  initialGuestbookPageCount,
  initialRsvps,
  initialRsvpCount,
  initialRsvpPage,
  initialRsvpPageCount,
  initialActiveTab,
}: {
  initialInvitations: Invitation[];
  initialInvitationId: string;
  initialGuests: Guest[];
  initialGuestCount: number;
  initialGuestPage: number;
  initialGuestPageCount: number;
  initialCheckedInCount: number;
  initialAttendeeCount: number;
  initialGuestbookEntries: GuestbookEntry[];
  initialGuestbookEntryCount: number;
  initialGuestbookPage: number;
  initialGuestbookPageCount: number;
  initialRsvps: Rsvp[];
  initialRsvpCount: number;
  initialRsvpPage: number;
  initialRsvpPageCount: number;
  initialActiveTab: "entries" | "guests" | "rsvps";
}) {
  const [invitations, setInvitations] = useState(initialInvitations);
  const [invitationId, setInvitationId] = useState(initialInvitationId);
  const [invitationSearch, setInvitationSearch] = useState("");
  const [guests, setGuests] = useState<Guest[]>(initialGuests);
  const [guestbookEntries, setGuestbookEntries] = useState<GuestbookEntry[]>(initialGuestbookEntries);
  const [rsvps, setRsvps] = useState<Rsvp[]>(initialRsvps);
  const [guestCount, setGuestCount] = useState(initialGuestCount);
  const [guestPage, setGuestPage] = useState(initialGuestPage);
  const [guestPageCount, setGuestPageCount] = useState(initialGuestPageCount);
  const [guestbookEntryCount, setGuestbookEntryCount] = useState(initialGuestbookEntryCount);
  const [guestbookPage, setGuestbookPage] = useState(initialGuestbookPage);
  const [guestbookPageCount, setGuestbookPageCount] = useState(initialGuestbookPageCount);
  const [rsvpCount, setRsvpCount] = useState(initialRsvpCount);
  const [rsvpPage, setRsvpPage] = useState(initialRsvpPage);
  const [rsvpPageCount, setRsvpPageCount] = useState(initialRsvpPageCount);
  const [checkedInCount, setCheckedInCount] = useState(initialCheckedInCount);
  const [attendeeCount, setAttendeeCount] = useState(initialAttendeeCount);
  const [loadedInvitationId, setLoadedInvitationId] = useState(initialInvitationId);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [activeTab, setActiveTab] = useState<"entries" | "guests" | "rsvps">(initialActiveTab);

  async function loadInvitationData(targetInvitationId: string, targetGuestPage: number, targetGuestbookPage: number, targetRsvpPage: number) {
    if (!targetInvitationId) return;
    setError("");
    setLoadingList(true);
    try {
      const query = new URLSearchParams({
        invitationId: targetInvitationId,
        guestPage: String(targetGuestPage),
        guestbookPage: String(targetGuestbookPage),
        rsvpPage: String(targetRsvpPage),
      });
      const response = await sessionFetch(`/api/admin/guestbook?${query}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Daftar tamu gagal dimuat.");
      setGuests(result.guests as Guest[]);
      setGuestbookEntries(result.guestbookEntries as GuestbookEntry[]);
      setRsvps(result.rsvps as Rsvp[]);
      setGuestCount(result.guestCount as number);
      setGuestPage(result.guestPage as number);
      setGuestPageCount(result.guestPageCount as number);
      setGuestbookEntryCount(result.guestbookEntryCount as number);
      setGuestbookPage(result.guestbookPage as number);
      setGuestbookPageCount(result.guestbookPageCount as number);
      setRsvpCount(result.rsvpCount as number);
      setRsvpPage(result.rsvpPage as number);
      setRsvpPageCount(result.rsvpPageCount as number);
      setCheckedInCount(result.checkedInCount as number);
      setAttendeeCount(result.attendeeCount as number);
      setLoadedInvitationId(targetInvitationId);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Daftar tamu gagal dimuat.");
    } finally {
      setLoadingList(false);
    }
  }

  const visibleGuests = loadedInvitationId === invitationId ? guests : [];
  const visibleGuestbookEntries = loadedInvitationId === invitationId ? guestbookEntries : [];
  const visibleRsvps = loadedInvitationId === invitationId ? rsvps : [];
  const normalizedInvitationSearch = invitationSearch.trim().toLowerCase();
  const matchingInvitations = invitations.filter((invitation) =>
    [invitation.title, invitation.slug, invitation.owner?.name ?? "", invitation.owner?.email ?? ""]
      .some((value) => value.toLowerCase().includes(normalizedInvitationSearch)),
  );
  const selectedInvitation = invitations.find((invitation) => invitation.id === invitationId);

  async function createInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = event.currentTarget;
    try {
      const response = await sessionFetch("/api/admin/invitations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: new FormData(form).get("title") }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Undangan gagal dibuat.");
      setInvitations((current) => [...current, result.invitation as Invitation]);
      setInvitationId((result.invitation as Invitation).id);
      setInvitationSearch("");
      await loadInvitationData((result.invitation as Invitation).id, 1, 1, 1);
      form.reset();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Undangan gagal dibuat.");
    } finally {
      setPending(false);
    }
  }

  async function createGuest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = event.currentTarget;
    const values = new FormData(form);
    try {
      const response = await sessionFetch("/api/admin/guestbook", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          invitationId,
          name: values.get("name"),
          phone: values.get("phone"),
          maxCompanions: values.get("maxCompanions"),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Tamu gagal ditambahkan.");
      setGuests((current) => [...current, { ...(result.guest as Guest), archived: false }]);
      setGuestCount((current) => current + 1);
      form.reset();
      await loadInvitationData(invitationId, 1, guestbookPage, rsvpPage);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Tamu gagal ditambahkan.");
    } finally {
      setPending(false);
    }
  }

  async function updateGuest(event: FormEvent<HTMLFormElement>, guest: Guest) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setError("");
    setPending(true);
    try {
      const response = await sessionFetch("/api/admin/guestbook", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          guestId: guest.id,
          invitationId,
          name: values.get("name"),
          phone: values.get("phone"),
          maxCompanions: values.get("maxCompanions"),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Data tamu gagal diperbarui.");
      setGuests((current) => current.map((item) => item.id === guest.id
        ? { ...item, ...result.guest, checkIn: item.checkIn, qr: item.qr }
        : item));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Data tamu gagal diperbarui.");
    } finally {
      setPending(false);
    }
  }

  async function archiveGuest(guest: Guest) {
    if (!(await confirmAction({
      title: `Arsipkan tamu ${guest.name}?`,
      text: "Data check-in tetap disimpan.",
      confirmButtonText: "Arsipkan tamu",
    }))) return;
    setError("");
    setPending(true);
    try {
      const response = await sessionFetch("/api/admin/guestbook", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ invitationId, guestId: guest.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Tamu gagal diarsipkan.");
      setGuests((current) => current.filter((item) => item.id !== guest.id));
      void showToast("Tamu berhasil diarsipkan.", "success");
      await loadInvitationData(invitationId, guestPage, guestbookPage, rsvpPage);
    } catch (archiveError) {
      setError(archiveError instanceof Error ? archiveError.message : "Tamu gagal diarsipkan.");
    } finally {
      setPending(false);
    }
  }

  async function showQr(guest: Guest) {
    setError("");
    try {
      const url = `${window.location.origin}/check-in/${guest.token}`;
      const qr = await QRCode.toDataURL(url, { width: 280, margin: 1, errorCorrectionLevel: "M" });
      setGuests((current) => current.map((item) => item.id === guest.id ? { ...item, qr } : item));
    } catch (qrError) {
      setError(qrError instanceof Error ? qrError.message : "QR tidak dapat dibuat.");
    }
  }

  function shareGuestInvitation(guest: Guest) {
    if (!selectedInvitation) {
      setError("Pilih undangan terlebih dahulu.");
      return;
    }
    if (selectedInvitation.status !== "PUBLISHED") {
      setError("Terbitkan undangan terlebih dahulu sebelum membagikan link personal.");
      return;
    }
    const invitationUrl = new URL(
      `/undangan/${encodeURIComponent(selectedInvitation.slug)}?token=${encodeURIComponent(guest.token)}`,
      window.location.origin,
    ).toString();
    const message = `Halo ${guest.name}, kami mengundang Anda ke ${selectedInvitation.title}. Lihat undangan: ${invitationUrl}`;
    window.location.assign(buildWhatsAppShareUrl(guest.phone, message));
  }

  function shareGuestCheckIn(guest: Guest) {
    if (!selectedInvitation) {
      setError("Pilih undangan terlebih dahulu.");
      return;
    }
    const checkInUrl = new URL(`/check-in/${guest.token}`, window.location.origin).toString();
    const message = `Halo ${guest.name}, ini tautan check-in untuk ${selectedInvitation.title}: ${checkInUrl}`;
    window.location.assign(buildWhatsAppShareUrl(guest.phone, message));
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const tabs = ["rsvps", "entries", "guests"] as const;
    const currentIndex = tabs.indexOf(activeTab);
    const nextTab = event.key === "Home"
      ? tabs[0]
      : event.key === "End"
        ? tabs[tabs.length - 1]
        : tabs[(currentIndex + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    setActiveTab(nextTab);
    document.getElementById(`admin-guestbook-tab-${nextTab}`)?.focus();
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-8">
      <header className="mb-7">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Kehadiran dengan QR</p>
        <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Buku tamu online</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#756e63]">
          Buat tautan QR personal untuk setiap tamu. Saat dipindai, tamu mengonfirmasi jumlah orang yang hadir; check-in hanya bisa tercatat satu kali.
        </p>
        <p className="mt-1 text-xs text-[#827866]">Undangan WA mengirim tautan personal tamu; Check-in WA mengirim tautan pencatatan kehadiran.</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(280px,380px)_1fr]">
        <aside className="space-y-5">
          {invitations.length === 0 && (
            <section className="rounded-3xl border border-[#dfd5c4] bg-white p-6">
              <h2 className="font-semibold">Buat undangan untuk buku tamu</h2>
              <p className="mt-2 text-sm text-[#756e63]">Buat data undangan terlebih dahulu, lalu tambahkan daftar tamunya.</p>
              <form onSubmit={createInvitation} className="mt-4">
                <label className="block text-sm">Nama acara<Input name="title" required minLength={2} maxLength={120} className={fieldClass} placeholder="Pernikahan Andi & Siti" /></label>
                <Button disabled={pending} className="mt-3 w-full rounded-full bg-[#9b4e3f] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">Buat undangan</Button>
              </form>
            </section>
          )}

          {invitations.length > 0 && (
            <>
              <section className="rounded-3xl border border-[#dfd5c4] bg-white p-6">
                <label className="block text-sm font-semibold" htmlFor="invitation-search">Cari acara atau pelanggan</label>
                <Input
                  id="invitation-search"
                  type="search"
                  value={invitationSearch}
                  onChange={(event) => setInvitationSearch(event.target.value)}
                  placeholder="Nama acara, nama/email, atau slug"
                  className={fieldClass}
                />
                <p className="mt-1.5 text-xs text-[#827866]" aria-live="polite">
                  {matchingInvitations.length} dari {invitations.length} undangan cocok
                </p>
                <label className="mt-3 block text-sm font-semibold" htmlFor="invitation">Pilih undangan</label>
                <NativeSelect
                  id="invitation"
                  value={invitationId}
                  disabled={loadingList}
                  onChange={(event) => {
                    const selectedId = event.target.value;
                    setInvitationId(selectedId);
                    setLoadedInvitationId("");
                    void loadInvitationData(selectedId, 1, 1, 1);
                    setInvitationSearch("");
                  }}
                  className={fieldClass}
                >
                  {selectedInvitation && !matchingInvitations.some((item) => item.id === selectedInvitation.id) && (
                    <option value={selectedInvitation.id}>
                      Terpilih: {selectedInvitation.title} · {selectedInvitation.owner?.email ?? selectedInvitation.slug}
                    </option>
                  )}
                  {matchingInvitations.map((invitation) => (
                    <option key={invitation.id} value={invitation.id}>
                      {invitation.title} · {invitation.owner?.name ?? invitation.slug}
                      {invitation.owner?.email ? ` (${invitation.owner.email})` : ""}
                    </option>
                  ))}
                </NativeSelect>
                {matchingInvitations.length === 0 && (
                  <p className="mt-2 text-xs text-[#827866]">Tidak ada undangan yang cocok. Coba kata kunci lain.</p>
                )}
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-medium text-[#9b4e3f]">Tambah undangan</summary>
                  <form onSubmit={createInvitation} className="mt-3">
                    <label className="block text-sm">Nama acara<Input name="title" required minLength={2} maxLength={120} className={fieldClass} placeholder="Pernikahan Andi & Siti" /></label>
                    <Button disabled={pending} className="mt-3 rounded-full border border-[#d7cbb7] px-4 py-2 text-sm font-semibold">Buat undangan</Button>
                  </form>
                </details>
              </section>

              <section className="rounded-3xl border border-[#dfd5c4] bg-white p-6">
                <h2 className="font-semibold">Tambah tamu</h2>
                <form onSubmit={createGuest} className="mt-3 space-y-3">
                  <label className="block text-sm">Nama tamu<Input name="name" required minLength={2} maxLength={120} className={fieldClass} /></label>
                  <label className="block text-sm">Nomor WhatsApp (opsional)<Input name="phone" type="tel" maxLength={30} className={fieldClass} /></label>
                  <label className="block text-sm">Maksimal pendamping<Input name="maxCompanions" type="number" min={0} max={20} defaultValue={1} required className={fieldClass} /></label>
                  <p className="text-xs leading-5 text-[#827866]">Setiap tamu mendapat QR pribadi yang dapat dipindai untuk check-in.</p>
                  <Button disabled={pending} className="w-full rounded-full bg-[#9b4e3f] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">Simpan tamu</Button>
                </form>
              </section>
            </>
          )}
        </aside>

        <section>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-[#dfd5c4] bg-white p-4"><p className="text-xs text-[#827866]">Tamu terdaftar · termasuk arsip</p><p className="mt-1 text-2xl font-semibold">{loadedInvitationId === invitationId ? guestCount : "—"}</p></div>
            <div className="rounded-2xl border border-[#dfd5c4] bg-white p-4"><p className="text-xs text-[#827866]">Sudah check-in</p><p className="mt-1 text-2xl font-semibold">{loadedInvitationId === invitationId ? checkedInCount : "—"}</p></div>
            <div className="rounded-2xl border border-[#dfd5c4] bg-white p-4"><p className="text-xs text-[#827866]">Orang hadir</p><p className="mt-1 text-2xl font-semibold">{loadedInvitationId === invitationId ? attendeeCount : "—"}</p></div>
            <div className="rounded-2xl border border-[#dfd5c4] bg-white p-4"><p className="text-xs text-[#827866]">RSVP masuk</p><p className="mt-1 text-2xl font-semibold">{loadedInvitationId === invitationId ? rsvpCount : "—"}</p></div>
          </div>
          {error && <SweetAlertNotice message={error} icon="error" />}
          <div role="tablist" aria-label="Data buku tamu" aria-orientation="horizontal" className="mb-4 flex overflow-x-auto border-b border-[#dfd5c4]">
            <button
              id="admin-guestbook-tab-rsvps"
              type="button"
              role="tab"
              aria-selected={activeTab === "rsvps"}
              aria-controls="admin-guestbook-panel-rsvps"
              tabIndex={activeTab === "rsvps" ? 0 : -1}
              onClick={() => setActiveTab("rsvps")}
              onKeyDown={handleTabKeyDown}
              className={`shrink-0 border-b-2 px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9b4e3f] ${activeTab === "rsvps" ? "border-[#9b4e3f] text-[#9b4e3f]" : "border-transparent text-[#827866] hover:text-[#514940]"}`}
            >
              RSVP ({loadedInvitationId === invitationId ? rsvpCount : 0})
            </button>
            <button
              id="admin-guestbook-tab-entries"
              type="button"
              role="tab"
              aria-selected={activeTab === "entries"}
              aria-controls="admin-guestbook-panel-entries"
              tabIndex={activeTab === "entries" ? 0 : -1}
              onClick={() => setActiveTab("entries")}
              onKeyDown={handleTabKeyDown}
              className={`shrink-0 border-b-2 px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9b4e3f] ${activeTab === "entries" ? "border-[#9b4e3f] text-[#9b4e3f]" : "border-transparent text-[#827866] hover:text-[#514940]"}`}
            >
              Entri QR ({loadedInvitationId === invitationId ? guestbookEntryCount : 0})
            </button>
            <button
              id="admin-guestbook-tab-guests"
              type="button"
              role="tab"
              aria-selected={activeTab === "guests"}
              aria-controls="admin-guestbook-panel-guests"
              tabIndex={activeTab === "guests" ? 0 : -1}
              onClick={() => setActiveTab("guests")}
              onKeyDown={handleTabKeyDown}
              className={`shrink-0 border-b-2 px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9b4e3f] ${activeTab === "guests" ? "border-[#9b4e3f] text-[#9b4e3f]" : "border-transparent text-[#827866] hover:text-[#514940]"}`}
            >
              Tamu &amp; check-in ({loadedInvitationId === invitationId ? guestCount : 0})
            </button>
          </div>
          <div
            id="admin-guestbook-panel-rsvps"
            role="tabpanel"
            aria-labelledby="admin-guestbook-tab-rsvps"
            tabIndex={0}
            hidden={activeTab !== "rsvps"}
            className="focus-visible:outline-none"
          >
            {invitations.length === 0 ? (
              <p className="rounded-3xl border border-[#dfd5c4] bg-white p-8 text-sm text-[#756e63]">Buat undangan terlebih dahulu untuk menerima RSVP.</p>
            ) : loadedInvitationId !== invitationId ? (
              <p role="status" className="rounded-3xl border border-[#dfd5c4] bg-white p-8 text-sm text-[#756e63]">Memuat data RSVP...</p>
            ) : rsvpCount === 0 ? (
              <p className="rounded-3xl border border-[#dfd5c4] bg-white p-8 text-sm text-[#756e63]">Belum ada jawaban RSVP untuk undangan ini.</p>
            ) : (
              <section className="rounded-3xl border border-[#dfd5c4] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold">Konfirmasi kehadiran RSVP</h2>
                  <span className="text-xs text-[#827866]">{rsvpCount} jawaban · 20 per halaman</span>
                </div>
                <div className="mt-3 overflow-x-auto rounded-xl border border-[#eee8de]">
                  <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                    <thead className="bg-[#f5efe5] text-xs uppercase tracking-wide text-[#756e63]">
                      <tr>
                        <th scope="col" className="px-4 py-3 font-semibold">Nama</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Kehadiran</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Pesan</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Waktu konfirmasi</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eee8de]">
                      {visibleRsvps.map((rsvp) => (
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
                          <td className="px-4 py-3">
                            <AdminDeleteButton
                              endpoint={`/api/admin/records/rsvp/${encodeURIComponent(rsvp.id)}`}
                              title={`Hapus RSVP dari ${rsvp.guestName ?? "tamu"}?`}
                              text="Jawaban RSVP ini akan dihapus permanen."
                              successMessage="RSVP berhasil dihapus."
                              onDeleted={() => loadInvitationData(
                                invitationId,
                                guestPage,
                                guestbookPage,
                                visibleRsvps.length === 1 && rsvpPage > 1 ? rsvpPage - 1 : rsvpPage,
                              )}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  label="RSVP"
                  currentPage={rsvpPage}
                  pageCount={rsvpPageCount}
                  total={rsvpCount}
                  disabled={loadingList}
                  onPageChange={(page) => void loadInvitationData(invitationId, guestPage, guestbookPage, page)}
                />
              </section>
            )}
          </div>
          <div
            id="admin-guestbook-panel-entries"
            role="tabpanel"
            aria-labelledby="admin-guestbook-tab-entries"
            tabIndex={0}
            hidden={activeTab !== "entries"}
            className="focus-visible:outline-none"
          >
            {invitations.length === 0 ? (
              <p className="rounded-3xl border border-[#dfd5c4] bg-white p-8 text-sm text-[#756e63]">Buat undangan terlebih dahulu untuk menerima entri buku tamu.</p>
            ) : loadedInvitationId !== invitationId ? (
              <p role="status" className="rounded-3xl border border-[#dfd5c4] bg-white p-8 text-sm text-[#756e63]">Memuat entri buku tamu...</p>
            ) : guestbookEntryCount === 0 ? (
              <p className="rounded-3xl border border-[#dfd5c4] bg-white p-8 text-sm text-[#756e63]">Belum ada entri dari QR buku tamu untuk undangan ini.</p>
            ) : (
              <section className="rounded-3xl border border-[#dfd5c4] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold">Entri buku tamu dari QR</h2>
                  <span className="text-xs text-[#827866]">{guestbookEntryCount} entri · 20 per halaman</span>
                </div>
                <div className="mt-3 overflow-x-auto rounded-xl border border-[#eee8de]">
                  <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                    <thead className="bg-[#f5efe5] text-xs uppercase tracking-wide text-[#756e63]">
                      <tr>
                        <th scope="col" className="px-4 py-3 font-semibold">Nama</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Alamat</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Waktu isi</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eee8de]">
                      {visibleGuestbookEntries.map((entry) => (
                        <tr key={entry.id} className="align-top">
                          <th scope="row" className="px-4 py-3 font-semibold">{entry.name}</th>
                          <td className="whitespace-pre-line px-4 py-3 text-[#756e63]">{entry.address}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-[#827866]">
                            <time dateTime={entry.createdAt}>{formatDateTime(entry.createdAt)}</time>
                          </td>
                          <td className="px-4 py-3">
                            <AdminDeleteButton
                              endpoint={`/api/admin/records/guestbook-entry/${encodeURIComponent(entry.id)}`}
                              title={`Hapus entri dari ${entry.name}?`}
                              text="Entri buku tamu ini akan dihapus permanen."
                              successMessage="Entri buku tamu berhasil dihapus."
                              onDeleted={() => loadInvitationData(
                                invitationId,
                                guestPage,
                                visibleGuestbookEntries.length === 1 && guestbookPage > 1 ? guestbookPage - 1 : guestbookPage,
                                rsvpPage,
                              )}
                            />
                          </td>
                        </tr>
                      ))}
                      {visibleGuestbookEntries.length === 0 && (
                        <tr><td colSpan={4} className="px-4 py-8 text-center text-sm text-[#827866]">Tidak ada entri pada halaman ini.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  label="entri"
                  currentPage={guestbookPage}
                  pageCount={guestbookPageCount}
                  total={guestbookEntryCount}
                  disabled={loadingList}
                  onPageChange={(page) => void loadInvitationData(invitationId, guestPage, page, rsvpPage)}
                />
              </section>
            )}
          </div>
          <div
            id="admin-guestbook-panel-guests"
            role="tabpanel"
            aria-labelledby="admin-guestbook-tab-guests"
            tabIndex={0}
            hidden={activeTab !== "guests"}
            className="focus-visible:outline-none"
          >
            {invitations.length === 0 ? (
              <p className="rounded-3xl border border-[#dfd5c4] bg-white p-8 text-sm text-[#756e63]">Buat undangan terlebih dahulu untuk menambahkan daftar tamu.</p>
            ) : loadedInvitationId !== invitationId ? (
              <p role="status" className="rounded-3xl border border-[#dfd5c4] bg-white p-8 text-sm text-[#756e63]">Memuat daftar tamu...</p>
            ) : guestCount === 0 ? (
              <p className="rounded-3xl border border-[#dfd5c4] bg-white p-8 text-sm text-[#756e63]">Belum ada tamu untuk undangan ini. Tambahkan tamu melalui formulir.</p>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-[#dfd5c4] bg-white">
                <table className="w-full min-w-[1080px] border-collapse text-left text-sm">
                  <thead className="bg-[#f5efe5] text-xs uppercase tracking-wide text-[#756e63]">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-semibold">Tamu</th>
                      <th scope="col" className="px-4 py-3 font-semibold">Pendamping</th>
                      <th scope="col" className="px-4 py-3 font-semibold">Check-in</th>
                      <th scope="col" className="px-4 py-3 font-semibold">QR &amp; tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eee8de]">
                    {visibleGuests.map((guest) => (
                      <tr key={guest.id} className="align-top">
                        <th scope="row" className="px-4 py-4 font-semibold">
                          {guest.name}
                          <p className="mt-1 text-xs font-normal text-[#827866]">{guest.phone || "Tanpa nomor telepon"}</p>
                          {guest.archived && <span className="mt-2 inline-flex rounded-full bg-[#eee8de] px-2.5 py-1 text-xs font-semibold text-[#756e63]">Diarsipkan</span>}
                        </th>
                        <td className="px-4 py-4">Maks. {guest.maxCompanions}</td>
                        <td className="px-4 py-4">
                          {guest.checkIn ? (
                            <span className="text-xs font-medium text-[#46613d]">
                              Hadir {guest.checkIn.attendeeCount} orang
                              <time className="mt-1 block text-[#827866]" dateTime={guest.checkIn.checkedInAt}>{formatDateTime(guest.checkIn.checkedInAt)}</time>
                            </span>
                          ) : <span className="text-xs text-[#827866]">Belum check-in</span>}
                        </td>
                        <td className="px-4 py-4">
                          {guest.archived ? (
                            <AdminDeleteButton
                              endpoint={`/api/admin/records/guest/${encodeURIComponent(guest.id)}`}
                              title={`Hapus data tamu ${guest.name} secara permanen?`}
                              text="Data tamu, check-in, dan RSVP yang terhubung akan dihapus permanen."
                              successMessage="Data tamu dan catatan terkait berhasil dihapus."
                              onDeleted={() => loadInvitationData(
                                invitationId,
                                visibleGuests.length === 1 && guestPage > 1 ? guestPage - 1 : guestPage,
                                guestbookPage,
                                rsvpPage,
                              )}
                            />
                          ) : (
                            <>
                              <div className="mb-2 flex flex-wrap gap-2">
                                {selectedInvitation?.status === "PUBLISHED" && (
                                  <Button type="button" onClick={() => shareGuestInvitation(guest)} className="rounded-full bg-[#25d366] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1fb95a]">Undangan WA</Button>
                                )}
                                <Button type="button" onClick={() => shareGuestCheckIn(guest)} className="rounded-full border border-[#d7cbb7] px-3 py-1.5 text-xs font-semibold">Check-in WA</Button>
                              </div>
                              <Button type="button" onClick={() => showQr(guest)} className="rounded-full border border-[#d7cbb7] px-3 py-1.5 text-xs font-semibold hover:border-[#9b4e3f]">
                                {guest.qr ? "QR ditampilkan" : "Tampilkan QR"}
                              </Button>
                              {guest.qr && (
                                <div className="mt-2 flex items-center gap-2">
                                  <Image src={guest.qr} alt={`QR check-in ${guest.name}`} width={80} height={80} unoptimized />
                                  <a href={guest.qr} download={`check-in-${guest.name}.png`} className="text-xs font-semibold text-[#9b4e3f] underline">Unduh QR</a>
                                </div>
                              )}
                              <details className="mt-2 border-t border-[#eee8de] pt-2">
                                <summary className="cursor-pointer text-xs font-semibold text-[#9b4e3f]">Edit / arsip / hapus</summary>
                                <form onSubmit={(event) => void updateGuest(event, guest)} className="mt-3 grid min-w-64 gap-2">
                                  <Input name="name" required minLength={2} maxLength={120} defaultValue={guest.name} aria-label="Nama tamu" className={fieldClass} />
                                  <Input name="phone" type="tel" maxLength={30} defaultValue={guest.phone ?? ""} aria-label="Nomor WhatsApp" className={fieldClass} />
                                  <Input name="maxCompanions" type="number" min={0} max={20} required defaultValue={guest.maxCompanions} aria-label="Maksimal pendamping" className={fieldClass} />
                                  <Button disabled={pending} className="rounded-full border border-[#d7cbb7] px-3 py-1.5 text-xs font-semibold disabled:opacity-60">Simpan perubahan</Button>
                                  <Button type="button" disabled={pending} onClick={() => void archiveGuest(guest)} className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-60">Arsipkan tamu</Button>
                                  <AdminDeleteButton
                                    endpoint={`/api/admin/records/guest/${encodeURIComponent(guest.id)}`}
                                    title={`Hapus data tamu ${guest.name} secara permanen?`}
                                    text="Data tamu, check-in, dan RSVP yang terhubung akan dihapus permanen."
                                    successMessage="Data tamu dan catatan terkait berhasil dihapus."
                                    onDeleted={() => loadInvitationData(
                                      invitationId,
                                      visibleGuests.length === 1 && guestPage > 1 ? guestPage - 1 : guestPage,
                                      guestbookPage,
                                      rsvpPage,
                                    )}
                                  />
                                </form>
                                <a href={`/check-in/${guest.token}`} target="_blank" rel="noreferrer" className="mt-2 block break-all text-xs text-[#9b4e3f] underline">
                                  /check-in/{guest.token}
                                </a>
                              </details>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                    {visibleGuests.length === 0 && (
                      <tr><td colSpan={4} className="px-4 py-8 text-center text-sm text-[#827866]">Tidak ada tamu pada halaman ini.</td></tr>
                    )}
                  </tbody>
                </table>
                <Pagination
                  label="tamu"
                  currentPage={guestPage}
                  pageCount={guestPageCount}
                  total={guestCount}
                  disabled={loadingList}
                  onPageChange={(page) => void loadInvitationData(invitationId, page, guestbookPage, rsvpPage)}
                />
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function Pagination({
  label,
  currentPage,
  pageCount,
  total,
  disabled,
  onPageChange,
}: {
  label: string;
  currentPage: number;
  pageCount: number;
  total: number;
  disabled: boolean;
  onPageChange: (page: number) => void;
}) {
  return (
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eee8de] px-4 py-3 text-xs text-[#756e63]">
      <span>{total} {label} · Halaman {currentPage} dari {pageCount}</span>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={disabled || currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="rounded-full border border-[#d7cbb7] px-3 py-1.5 text-xs disabled:opacity-50"
        >
          Sebelumnya
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={disabled || currentPage >= pageCount}
          onClick={() => onPageChange(currentPage + 1)}
          className="rounded-full border border-[#d7cbb7] px-3 py-1.5 text-xs disabled:opacity-50"
        >
          Berikutnya
        </Button>
      </div>
    </footer>
  );
}
