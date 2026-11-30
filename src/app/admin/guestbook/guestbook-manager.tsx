"use client";

import Image from "next/image";
import QRCode from "qrcode";
import { useEffect, useState, type FormEvent } from "react";

type Invitation = { id: string; title: string; slug: string };
type Guest = {
  id: string;
  name: string;
  phone: string | null;
  token: string;
  maxCompanions: number;
  checkIn: { attendeeCount: number; checkedInAt: string } | null;
  qr?: string;
};

const fieldClass = "mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#9b4e3f]";

export default function GuestbookManager({ initialInvitations }: { initialInvitations: Invitation[] }) {
  const [invitations, setInvitations] = useState(initialInvitations);
  const [invitationId, setInvitationId] = useState(initialInvitations[0]?.id ?? "");
  const [guests, setGuests] = useState<Guest[]>([]);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!invitationId) return;

    let active = true;
    fetch(`/api/admin/guestbook?invitationId=${encodeURIComponent(invitationId)}`, {
      cache: "no-store",
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Daftar tamu gagal dimuat.");
        if (active) setGuests(result.guests as Guest[]);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Daftar tamu gagal dimuat.");
      });

    return () => {
      active = false;
    };
  }, [invitationId]);

  async function createInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = event.currentTarget;
    try {
      const response = await fetch("/api/admin/invitations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: new FormData(form).get("title") }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Undangan gagal dibuat.");
      setInvitations((current) => [...current, result.invitation as Invitation]);
      setInvitationId((result.invitation as Invitation).id);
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
      const response = await fetch("/api/admin/guestbook", {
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

  const checkedInCount = guests.filter((guest) => guest.checkIn).length;
  const attendeeCount = guests.reduce((sum, guest) => sum + (guest.checkIn?.attendeeCount ?? 0), 0);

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
                <label className="block text-sm">Nama acara<input name="title" required minLength={2} maxLength={120} className={fieldClass} placeholder="Pernikahan Andi & Siti" /></label>
                <button disabled={pending} className="mt-3 w-full rounded-full bg-[#9b4e3f] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">Buat undangan</button>
              </form>
            </section>
          )}

          {invitations.length > 0 && (
            <>
              <section className="rounded-3xl border border-[#dfd5c4] bg-white p-6">
                <label className="block text-sm font-semibold" htmlFor="invitation">Pilih undangan</label>
                <select id="invitation" value={invitationId} onChange={(event) => setInvitationId(event.target.value)} className={fieldClass}>
                  {invitations.map((invitation) => <option key={invitation.id} value={invitation.id}>{invitation.title}</option>)}
                </select>
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-medium text-[#9b4e3f]">Tambah undangan</summary>
                  <form onSubmit={createInvitation} className="mt-3">
                    <label className="block text-sm">Nama acara<input name="title" required minLength={2} maxLength={120} className={fieldClass} placeholder="Pernikahan Andi & Siti" /></label>
                    <button disabled={pending} className="mt-3 rounded-full border border-[#d7cbb7] px-4 py-2 text-sm font-semibold">Buat undangan</button>
                  </form>
                </details>
              </section>

              <section className="rounded-3xl border border-[#dfd5c4] bg-white p-6">
                <h2 className="font-semibold">Tambah tamu</h2>
                <form onSubmit={createGuest} className="mt-3 space-y-3">
                  <label className="block text-sm">Nama tamu<input name="name" required minLength={2} maxLength={120} className={fieldClass} /></label>
                  <label className="block text-sm">Nomor WhatsApp (opsional)<input name="phone" type="tel" maxLength={30} className={fieldClass} /></label>
                  <label className="block text-sm">Maksimal pendamping<input name="maxCompanions" type="number" min={0} max={20} defaultValue={1} required className={fieldClass} /></label>
                  <p className="text-xs leading-5 text-[#827866]">Setiap tamu mendapat QR pribadi yang dapat dipindai untuk check-in.</p>
                  <button disabled={pending} className="w-full rounded-full bg-[#9b4e3f] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">Simpan tamu</button>
                </form>
              </section>
            </>
          )}
        </aside>

        <section>
          <div className="mb-4 grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-[#dfd5c4] bg-white p-4"><p className="text-xs text-[#827866]">Tamu terdaftar</p><p className="mt-1 text-2xl font-semibold">{guests.length}</p></div>
            <div className="rounded-2xl border border-[#dfd5c4] bg-white p-4"><p className="text-xs text-[#827866]">Sudah check-in</p><p className="mt-1 text-2xl font-semibold">{checkedInCount}</p></div>
            <div className="rounded-2xl border border-[#dfd5c4] bg-white p-4"><p className="text-xs text-[#827866]">Orang hadir</p><p className="mt-1 text-2xl font-semibold">{attendeeCount}</p></div>
          </div>
          {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {invitations.length === 0 ? (
            <p className="rounded-3xl border border-[#dfd5c4] bg-white p-8 text-sm text-[#756e63]">Buat undangan terlebih dahulu untuk menambahkan daftar tamu.</p>
          ) : guests.length === 0 ? (
            <p className="rounded-3xl border border-[#dfd5c4] bg-white p-8 text-sm text-[#756e63]">Belum ada tamu untuk undangan ini. Tambahkan tamu melalui formulir.</p>
          ) : (
            <div className="space-y-3">
              {guests.map((guest) => (
                <article key={guest.id} className="rounded-3xl border border-[#dfd5c4] bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h2 className="font-semibold">{guest.name}</h2>
                      <p className="mt-1 text-xs text-[#827866]">{guest.phone || "Tanpa nomor telepon"} · Maks. {guest.maxCompanions} pendamping</p>
                      {guest.checkIn ? (
                        <p className="mt-2 text-sm font-medium text-[#46613d]">
                          Hadir {guest.checkIn.attendeeCount} orang · {new Date(guest.checkIn.checkedInAt).toLocaleString("id-ID")}
                        </p>
                      ) : (
                        <p className="mt-2 text-sm text-[#827866]">Belum check-in</p>
                      )}
                    </div>
                    <button type="button" onClick={() => showQr(guest)} className="rounded-full border border-[#d7cbb7] px-4 py-2 text-sm font-semibold hover:border-[#9b4e3f]">
                      Tampilkan QR
                    </button>
                  </div>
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
        </section>
      </div>
    </div>
  );
}
