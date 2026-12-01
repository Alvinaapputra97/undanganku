"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";

const fieldClass = "mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-4 py-3 text-sm outline-none focus:border-[#9b4e3f]";

export default function LoginForm({
  emailEnabled,
  authMessage,
  notice,
  redirectTo,
}: {
  emailEnabled: boolean;
  authMessage: string | null;
  notice: string | null;
  redirectTo?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [mode, setMode] = useState<"password" | "otp">("password");
  const [showPassword, setShowPassword] = useState(false);

  async function passwordLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const formData = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/password-login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      });
      const body = await response.text();
      let result: { error?: string; redirectTo?: string } = {};
      if (body) {
        try {
          result = JSON.parse(body) as { error?: string; redirectTo?: string };
        } catch {
          result = {};
        }
      }
      if (!response.ok) throw new Error(result.error ?? `Login gagal (HTTP ${response.status}).`);
      router.push(redirectTo ?? result.redirectTo ?? "/akun");
      router.refresh();
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "Login gagal.");
    } finally {
      setPending(false);
    }
  }

  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setPending(true);
    try {
      const response = await fetch("/api/auth/request-code", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Kode gagal dikirim.");
      setCodeSent(true);
      setMessage(result.message);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Kode gagal dikirim.");
    } finally {
      setPending(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const formData = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/verify-code", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, code: formData.get("code") }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Kode tidak valid.");
      router.push(redirectTo ?? result.redirectTo);
      router.refresh();
    } catch (verifyError) {
      setError(verifyError instanceof Error ? verifyError.message : "Kode tidak valid.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="w-full max-w-md rounded-3xl border border-[#dfd5c4] bg-white p-8 shadow-xl shadow-[#2d261f]/5">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Akun pelanggan</p>
      <h1 className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Masuk ke akun</h1>
      <p className="mt-2 text-sm leading-6 text-[#756e63]">Masuk untuk memilih paket dan mengatur undangan Anda.</p>
      {authMessage && <p role="alert" className="mt-4 rounded-xl bg-[#fff9eb] p-3 text-sm text-[#766342]">{authMessage}</p>}
      {notice && <p role="status" className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
      {mode === "password" ? (
        <form onSubmit={passwordLogin} className="mt-6">
          <label htmlFor="login-email" className="block text-sm font-medium">Email</label>
          <Input id="login-email" name="email" type="email" autoComplete="username" required maxLength={254} className={fieldClass} />
          <div className="mt-5 flex items-center justify-between gap-3">
            <label htmlFor="login-password" className="text-sm font-medium">Password</label>
            <Link href="/lupa-password" className="text-xs font-semibold text-[#a00058] hover:underline">Lupa password?</Link>
          </div>
          <div className="relative mt-1.5">
            <Input id="login-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required maxLength={256} className={`${fieldClass} pr-12`} />
            <Button type="button" variant="ghost" size="icon" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"} aria-pressed={showPassword} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full text-[#756e63] hover:bg-[#f8f4ec]">
              {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </Button>
          </div>
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
          <Button disabled={pending} className="mt-6 w-full rounded-full bg-[#a00058] px-5 py-3 font-semibold text-white disabled:opacity-60">
            {pending ? "Memeriksa..." : "Masuk"}
          </Button>
        </form>
      ) : (
        <form onSubmit={codeSent ? verifyCode : requestCode} className="mt-6">
          <label htmlFor="otp-email" className="block text-sm font-medium">Alamat email</label>
          <Input id="otp-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className={fieldClass} />
          {codeSent ? (
            <>
              <p className="mt-3 text-sm text-[#756e63]">Kode dikirim ke <strong>{email}</strong>.</p>
              <label htmlFor="code" className="mt-4 block text-sm font-medium">Kode akses 6 digit</label>
              <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required className={`${fieldClass} text-center text-xl tracking-[0.4em]`} />
            </>
          ) : <p className="mt-2 text-xs text-[#827866]">Kami kirim kode masuk sekali pakai ke email Anda.</p>}
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
          {message && <p role="status" className="mt-3 text-sm text-[#46613d]">{message}</p>}
          <Button disabled={pending} className="mt-5 w-full rounded-full bg-[#2d3047] px-5 py-3 font-semibold text-white disabled:opacity-60">
            {pending ? "Memproses..." : codeSent ? "Verifikasi dan masuk" : "Kirim kode akses"}
          </Button>
          <Button type="button" onClick={() => { setMode("password"); setCodeSent(false); setError(""); setMessage(""); }} className="mt-3 w-full text-sm text-[#756e63] underline">Kembali ke login password</Button>
        </form>
      )}

      <div className="my-5 flex items-center gap-3 text-xs font-semibold uppercase text-[#9b9b9b]">
        <span className="h-px flex-1 bg-[#e8dfd2]" />atau<span className="h-px flex-1 bg-[#e8dfd2]" />
      </div>
      <div className="space-y-3">
        {emailEnabled && mode === "password" && (
          <Button type="button" onClick={() => { setMode("otp"); setError(""); }} className="w-full rounded-xl bg-[#2d3047] px-5 py-3 text-sm font-semibold text-white hover:bg-[#22243a]">
            Masuk dengan kode akses
          </Button>
        )}
        {!emailEnabled && <p className="text-center text-xs leading-5 text-[#827866]">Login OTP dan reset password memerlukan konfigurasi SMTP lengkap, termasuk kredensial pengirim. Login dengan password tetap bisa digunakan.</p>}
        <Link href="/daftar" className="block w-full rounded-xl bg-[#f8eef3] px-5 py-3 text-center text-sm font-medium text-[#a00058] hover:bg-[#f3e3ec]">Buat akun baru</Link>
      </div>
    </section>
  );
}
