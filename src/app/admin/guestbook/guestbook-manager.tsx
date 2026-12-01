"use client";

import { sessionFetch } from "@/lib/session-fetch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import Image from "next/image";
import QRCode from "qrcode";
import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { formatDateTime } from "@/lib/date-format";

type Invitation = {
  id: string;
  title: string;
  slug: string;
  owner?: { name: string; email: string } | null;
};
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

export default function GuestbookManager({ initialInvitations }: { initialInvitations: Invitation[] }) {
  const [invitations, setInvitations] = useState(initialInvitations);
  const [invitationId, setInvitationId] = useState(initialInvitations[0]?.id ?? "");
  const [invitationSearch, setInvitationSearch] = useState("");
  const [guests, setGuests] = useState<Guest[]>([]);
  const [guestbookEntries, setGuestbookEntries] = useState<GuestbookEntry[]>([]);
  const [loadedInvitationId, setLoadedInvitationId] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [activeTab, setActiveTab] = useState<"entries" | "guests">("entries");

  useEffect(() => {
    if (!invitationId) return;

    let active = true;
    sessionFetch(`/api/admin/guestbook?invitationId=${encodeURIComponent(invitationId)}`, {
      cache: "no-store",
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Daftar tamu gagal dimuat.");
        if (active) {
          setGuests(result.guests as Guest[]);
          setGuestbookEntries(result.guestbookEntries as GuestbookEntry[]);
          setLoadedInvitationId(invitationId);
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Daftar tamu gagal dimuat.");
      });

    return () => {
      active = false;
    };
  }, [invitationId]);

  const visibleGuests = loadedInvitationId === invitationId ? guests : [];
  const visibleGuestbookEntries = loadedInvitationId === invitationId ? guestbookEntries : [];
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
      setGuests((current) => [...current, result.guest as Guest]);
      form.reset();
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
    if (!window.confirm(`Arsipkan tamu ${guest.name}? Data check-in tetap disimpan.`)) return;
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

  const checkedInCount = visibleGuests.filter((guest) => guest.checkIn).length;
  const attendeeCount = visibleGuests.reduce((sum, guest) => sum + (guest.checkIn?.attendeeCount ?? 0), 0);

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const nextTab = event.key === "Home"
      ? "entries"
      : event.key === "End"
        ? "guests"
        : activeTab === "entries"
          ? "guests"
          : "entries";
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
                  onChange={(event) => {
                    setInvitationId(event.target.value);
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
          <div className="mb-4 grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-[#dfd5c4] bg-white p-4"><p className="text-xs text-[#827866]">Tamu terdaftar</p><p className="mt-1 text-2xl font-semibold">{visibleGuests.length}</p></div>
            <div className="rounded-2xl border border-[#dfd5c4] bg-white p-4"><p className="text-xs text-[#827866]">Sudah check-in</p><p className="mt-1 text-2xl font-semibold">{checkedInCount}</p></div>
            <div className="rounded-2xl border border-[#dfd5c4] bg-white p-4"><p className="text-xs text-[#827866]">Orang hadir</p><p className="mt-1 text-2xl font-semibold">{attendeeCount}</p></div>
          </div>
          {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div role="tablist" aria-label="Data buku tamu" aria-orientation="horizontal" className="mb-4 flex overflow-x-auto border-b border-[#dfd5c4]">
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
              Entri QR ({visibleGuestbookEntries.length})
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
              Tamu &amp; check-in ({visibleGuests.length})
            </button>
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
            ) : visibleGuestbookEntries.length === 0 ? (
              <p className="rounded-3xl border border-[#dfd5c4] bg-white p-8 text-sm text-[#756e63]">Belum ada entri dari QR buku tamu untuk undangan ini.</p>
            ) : (
              <section className="rounded-3xl border border-[#dfd5c4] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold">Entri buku tamu dari QR</h2>
                  <span className="text-xs text-[#827866]">Menampilkan hingga 200 entri terbaru</span>
                </div>
                <div className="mt-3 divide-y divide-[#eee8de]">
                  {visibleGuestbookEntries.map((entry) => (
                    <article key={entry.id} className="py-3 first:pt-0 last:pb-0">
                      <h3 className="text-sm font-semibold">{entry.name}</h3>
                      <p className="mt-1 whitespace-pre-line text-sm text-[#756e63]">{entry.address}</p>
                      <time className="mt-1 block text-xs text-[#827866]" dateTime={entry.createdAt}>{formatDateTime(entry.createdAt)}</time>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
          <div
            id="admin-guestbook-panel-guests"
            role="tabpanel"
            aria-labelledby="admin-guestbook-tab-guests"
            tabIndex={0}
            hidden={activeTab !== "guests"}
            className="space-y-3 focus-visible:outline-none"
          >
            {invitations.length === 0 ? (
              <p className="rounded-3xl border border-[#dfd5c4] bg-white p-8 text-sm text-[#756e63]">Buat undangan terlebih dahulu untuk menambahkan daftar tamu.</p>
            ) : visibleGuests.length === 0 ? (
              <p className="rounded-3xl border border-[#dfd5c4] bg-white p-8 text-sm text-[#756e63]">Belum ada tamu untuk undangan ini. Tambahkan tamu melalui formulir.</p>
            ) : (
              <div className="space-y-3">
                {visibleGuests.map((guest) => (
                  <article key={guest.id} className="rounded-3xl border border-[#dfd5c4] bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <h2 className="font-semibold">{guest.name}</h2>
                        <p className="mt-1 text-xs text-[#827866]">{guest.phone || "Tanpa nomor telepon"} · Maks. {guest.maxCompanions} pendamping</p>
                        {guest.checkIn ? (
                          <p className="mt-2 text-sm font-medium text-[#46613d]">
                            Hadir {guest.checkIn.attendeeCount} orang · {formatDateTime(guest.checkIn.checkedInAt)}
                          </p>
                        ) : (
                          <p className="mt-2 text-sm text-[#827866]">Belum check-in</p>
                        )}
                      </div>
                      <Button type="button" onClick={() => showQr(guest)} className="rounded-full border border-[#d7cbb7] px-4 py-2 text-sm font-semibold hover:border-[#9b4e3f]">
                        Tampilkan QR
                      </Button>
                    </div>
                    <details className="mt-4 border-t border-[#eee8de] pt-3">
                      <summary className="cursor-pointer text-xs font-semibold text-[#9b4e3f]">Edit data / arsipkan tamu</summary>
                      <form onSubmit={(event) => void updateGuest(event, guest)} className="mt-3 grid gap-3 sm:grid-cols-3">
                        <Input name="name" required minLength={2} maxLength={120} defaultValue={guest.name} aria-label="Nama tamu" className={fieldClass} />
                        <Input name="phone" type="tel" maxLength={30} defaultValue={guest.phone ?? ""} aria-label="Nomor WhatsApp" className={fieldClass} />
                        <Input name="maxCompanions" type="number" min={0} max={20} required defaultValue={guest.maxCompanions} aria-label="Maksimal pendamping" className={fieldClass} />
                        <div className="flex flex-wrap gap-2 sm:col-span-3">
                          <Button disabled={pending} className="rounded-full border border-[#d7cbb7] px-4 py-2 text-xs font-semibold disabled:opacity-60">Simpan perubahan</Button>
                          <Button type="button" disabled={pending} onClick={() => void archiveGuest(guest)} className="rounded-full border border-red-200 px-4 py-2 text-xs font-semibold text-red-700 disabled:opacity-60">Arsipkan tamu</Button>
                        </div>
                      </form>
                    </details>
                    {guest.qr && (
                      <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#eee8de] pt-4">
                        <Image src={guest.qr} alt={`QR check-in ${guest.name}`} width={140} height={140} unoptimized />
                        <div className="min-w-0">
                          <p className="text-xs text-[#827866]">Tautan check-in personal</p>
                          <a href={guest.qr} download={`check-in-${guest.name}.png`} className="mt-1 inline-block text-sm font-semibold text-[#9b4e3f] underline">
                            Unduh QR
                          </a>
                          <a href={`/check-in/${guest.token}`} target="_blank" rel="noreferrer" className="mt-1 block break-all text-sm text-[#9b4e3f] underline">
                            /check-in/{guest.token}
                          </a>
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
