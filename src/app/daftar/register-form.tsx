"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const fieldClass = "mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-4 py-3 text-sm outline-none focus:border-[#9b4e3f]";

export default function RegisterForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setPending(true);
    const formData = new FormData(event.currentTarget);

    try {
      const password = String(formData.get("password") ?? "");
      if (!codeSent && password !== formData.get("confirmPassword")) {
        throw new Error("Konfirmasi kata sandi tidak sama.");
      }

      const response = await fetch(
        codeSent ? "/api/auth/register/verify-code" : "/api/auth/register/request-code",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(codeSent
            ? { email, code: formData.get("code") }
            : {
                name: formData.get("name"),
                email: formData.get("email"),
                password,
              }),
        },
      );
      const body = await response.text();
      let result: { error?: string; message?: string; redirectTo?: string } = {};
      if (body) {
        try {
          result = JSON.parse(body) as typeof result;
        } catch {
          result = {};
        }
      }
      if (!response.ok) throw new Error(result.error ?? `Pendaftaran gagal (HTTP ${response.status}).`);

      if (codeSent) {
        router.push(result.redirectTo ?? "/akun");
        router.refresh();
      } else {
        setEmail(String(formData.get("email") ?? "").trim().toLowerCase());
        setCodeSent(true);
        setMessage(result.message ?? "Kode verifikasi telah dikirim ke email.");
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Pendaftaran gagal.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="w-full max-w-md rounded-3xl border border-[#dfd5c4] bg-white p-8 shadow-xl shadow-[#2d261f]/5">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Akun pelanggan</p>
      <h1 className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Buat akun baru</h1>
      <p className="mt-2 text-sm leading-6 text-[#756e63]">Verifikasi email dengan kode OTP untuk menyelesaikan pendaftaran. Setelah terdaftar, Anda dapat masuk dengan email dan kata sandi.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        {!codeSent ? (
          <>
            <label className="block text-sm font-medium" htmlFor="name">Nama
              <Input id="name" name="name" autoComplete="name" minLength={2} maxLength={120} required className={fieldClass} />
            </label>
            <label className="block text-sm font-medium" htmlFor="email">Email
              <Input id="email" name="email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} className={fieldClass} />
            </label>
            <label className="block text-sm font-medium" htmlFor="password">Kata sandi (minimal 12 karakter)
              <Input id="password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={256} required className={fieldClass} />
            </label>
            <label className="block text-sm font-medium" htmlFor="confirmPassword">Ulangi kata sandi
              <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={256} required className={fieldClass} />
            </label>
          </>
        ) : (
          <>
            <p className="rounded-xl bg-[#f8f4ec] p-3 text-sm text-[#756e63]">Masukkan kode 6 digit yang dikirim ke <strong>{email}</strong>.</p>
            <label className="block text-sm font-medium" htmlFor="code">Kode OTP
              <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required className={`${fieldClass} text-center text-xl tracking-[0.4em]`} />
            </label>
          </>
        )}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="text-sm text-[#46613d]">{message}</p>}
        <Button disabled={pending} className="w-full rounded-full bg-[#a00058] px-5 py-3 font-semibold text-white disabled:opacity-60">
          {pending ? "Memproses..." : codeSent ? "Verifikasi dan buat akun" : "Kirim kode OTP"}
        </Button>
        {codeSent && <Button type="button" onClick={() => { setCodeSent(false); setMessage(""); setError(""); }} className="w-full text-sm text-[#756e63] underline">Kembali ke data pendaftaran</Button>}
      </form>
      <p className="mt-5 text-center text-sm text-[#756e63]">Sudah punya akun? <Link href="/login" className="font-semibold text-[#9b4e3f] underline">Masuk</Link></p>
    </section>
  );
}
