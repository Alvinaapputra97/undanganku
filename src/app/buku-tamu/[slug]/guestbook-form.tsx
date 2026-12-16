"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useState, type FormEvent } from "react";
import SweetAlertNotice from "@/components/sweet-alert-notice";

const fieldClass = "mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#9b4e3f]";

export default function GuestbookForm({ slug, title }: { slug: string; title: string }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submitEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    setError("");
    const form = event.currentTarget;
    const values = new FormData(form);
    try {
      const response = await fetch(`/api/public/invitations/${encodeURIComponent(slug)}/guestbook`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: values.get("name"),
          address: values.get("address"),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Buku tamu gagal disimpan.");
      form.reset();
      setMessage("Terima kasih, nama dan alamat berhasil dicatat di buku tamu.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Buku tamu gagal disimpan.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f8f4ec] px-4 py-10">
      <section className="w-full max-w-lg rounded-3xl border border-[#dfd5c4] bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Buku Tamu</p>
        <h1 className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-[#756e63]">Silakan isi nama dan alamat sebagai catatan kehadiran Anda.</p>
        <form onSubmit={submitEntry} className="mt-6 space-y-4">
          <label className="block text-sm font-medium">Nama<Input name="name" required minLength={2} maxLength={120} autoComplete="name" className={fieldClass} /></label>
          <label className="block text-sm font-medium">Alamat<Textarea name="address" required minLength={3} maxLength={300} autoComplete="street-address" rows={3} className={fieldClass} /></label>
          {error && <SweetAlertNotice message={error} icon="error" />}
          {message && <SweetAlertNotice message={message} icon="success" />}
          <Button type="submit" disabled={pending} className="w-full rounded-full bg-[#9b4e3f] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
            {pending ? "Menyimpan..." : "Kirim buku tamu"}
          </Button>
        </form>
      </section>
    </main>
  );
}
