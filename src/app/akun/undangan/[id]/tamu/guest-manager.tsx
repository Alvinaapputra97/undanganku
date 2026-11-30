"use client";

import Image from "next/image";
import QRCode from "qrcode";
import { useState, type FormEvent } from "react";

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

export default function GuestManager({
  invitationId,
  slug,
  isPublished,
  guestLimit,
  hasActivePlan,
  initialGuests,
}: {
  invitationId: string;
  slug: string;
  isPublished: boolean;
  guestLimit: number;
  hasActivePlan: boolean;
  initialGuests: Guest[];
}) {
  const [guests, setGuests] = useState(initialGuests);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function addGuest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = event.currentTarget;
    const values = new FormData(form);
    try {
      const response = await fetch(`/api/account/invitations/${invitationId}/guests`, {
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

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <header className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Tamu undangan</p>
        <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Link pribadi &amp; buku tamu</h1>
        <p className="mt-2 text-sm text-[#756e63]">Tautan dan QR tamu hanya membuka undangan dalam mode lihat. Check-in, bila diperlukan, memakai QR terpisah dari buku tamu admin.</p>
        {!isPublished && <p className="mt-3 rounded-xl bg-[#fff9eb] p-3 text-sm text-[#766342]">Terbitkan undangan terlebih dahulu agar tautan dan QR tamu dapat dibuka.</p>}
      </header>
      <div className="grid gap-6 lg:grid-cols-[minmax(280px,380px)_1fr]">
        <section className="h-fit rounded-3xl border border-[#dfd5c4] bg-white p-6">
          <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">Daftar tamu</h2><p className="text-xs text-[#827866]">{guests.length} / {guestLimit || "—"}</p></div>
          {!hasActivePlan && <p className="mt-3 rounded-xl bg-[#fff9eb] p-3 text-xs text-[#766342]">Plan tidak aktif; penambahan tamu dinonaktifkan.</p>}
          <form onSubmit={addGuest} className="mt-4 space-y-3">
            <label className="block text-sm">Nama tamu<input name="name" required minLength={2} maxLength={120} className={fieldClass} /></label>
            <label className="block text-sm">WhatsApp (opsional)<input name="phone" type="tel" maxLength={30} className={fieldClass} /></label>
            <label className="block text-sm">Maksimal pendamping<input name="maxCompanions" type="number" min={0} max={20} defaultValue={1} required className={fieldClass} /></label>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <button disabled={pending || !hasActivePlan || guests.length >= guestLimit} className="w-full rounded-full bg-[#9b4e3f] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">
              {pending ? "Menyimpan..." : guests.length >= guestLimit ? "Kuota tamu habis" : "Tambah tamu"}
            </button>
          </form>
        </section>

        <section className="space-y-3">
          {guests.length === 0 ? <p className="rounded-3xl border border-[#dfd5c4] bg-white p-7 text-sm text-[#756e63]">Belum ada tamu yang ditambahkan.</p> : guests.map((guest) => {
            const invitationUrl = `/undangan/${slug}?token=${encodeURIComponent(guest.token)}`;
            return (
              <article key={guest.id} className="rounded-3xl border border-[#dfd5c4] bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><h2 className="font-semibold">{guest.name}</h2><p className="mt-1 text-xs text-[#827866]">{guest.phone || "Tanpa nomor telepon"} · Maks. {guest.maxCompanions} pendamping</p></div>
                  {isPublished && <button type="button" onClick={() => showQr(guest)} className="rounded-full border border-[#d7cbb7] px-4 py-2 text-sm font-semibold">Buat QR view</button>}
                </div>
                {isPublished && <a href={invitationUrl} target="_blank" rel="noreferrer" className="mt-3 block break-all text-sm text-[#9b4e3f] underline">{typeof window === "undefined" ? `/undangan/${slug}?token=${guest.token}` : `${window.location.origin}${invitationUrl}`}</a>}
                {guest.checkIn && <p className="mt-2 text-sm text-[#46613d]">Check-in {guest.checkIn.attendeeCount} orang · {new Date(guest.checkIn.checkedInAt).toLocaleString("id-ID")}</p>}
                {guest.qr && <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#eee8de] pt-3"><Image src={guest.qr} alt={`QR undangan ${guest.name}`} width={140} height={140} unoptimized /><a href={guest.qr} download={`undangan-${guest.name}.png`} className="text-sm font-semibold text-[#9b4e3f] underline">Unduh QR</a></div>}
              </article>
            );
          })}
        </section>
      </div>
    </main>
  );
}
