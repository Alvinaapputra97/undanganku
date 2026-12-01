"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { useState, type FormEvent } from "react";

const fieldClass = "mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-4 py-3 text-sm outline-none focus:border-[#9b4e3f]";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setPending(true);
    try {
      const response = await fetch("/api/auth/request-password-reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = await response.text();
      let result: { error?: string; message?: string } = {};
      if (body) {
        try {
          result = JSON.parse(body) as { error?: string; message?: string };
        } catch {
          result = {};
        }
      }
      if (!response.ok) throw new Error(result.error ?? `Permintaan gagal (HTTP ${response.status}).`);
      setMessage(result.message ?? "Jika akun tersedia, tautan reset akan dikirim.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Permintaan reset gagal.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f8f4ec] px-5 py-10">
      <div className="w-full max-w-md">
        <Link href="/login" className="mb-5 inline-block text-sm text-[#756e63] hover:text-[#9b4e3f]">← Kembali ke login</Link>
        <section className="w-full rounded-3xl border border-[#dfd5c4] bg-white p-8 shadow-xl shadow-[#2d261f]/5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Bantuan akun</p>
          <h1 className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Lupa password?</h1>
          <p className="mt-2 text-sm leading-6 text-[#756e63]">Masukkan email akun. Jika layanan email sudah dikonfigurasi, kami akan mengirim tautan reset yang berlaku 30 menit.</p>
          <form onSubmit={submit} className="mt-6">
            <label htmlFor="email" className="block text-sm font-medium">Email akun</label>
            <Input id="email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} className={fieldClass} />
            {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {message && <p role="status" className="mt-3 rounded-xl bg-green-50 p-3 text-sm text-green-800">{message}</p>}
            <Button disabled={pending} className="mt-5 h-12 w-full rounded-xl bg-[#a00058] px-5 font-semibold text-white shadow-sm shadow-[#a00058]/10 transition hover:bg-[#88004a] disabled:opacity-60">
              {pending ? "Mengirim..." : "Kirim tautan reset"}
            </Button>
          </form>
          <Link href="/login" className="mt-4 block h-11 w-full rounded-xl border border-[#dfd5c4] px-5 text-center text-sm font-semibold leading-[44px] text-[#756e63] transition hover:border-[#cbbdab] hover:bg-[#f8f4ec] hover:text-[#9b4e3f]">Kembali ke login</Link>
        </section>
      </div>
    </main>
  );
}
