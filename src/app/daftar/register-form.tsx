"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { getPasswordRequirements, isPasswordStrong, PASSWORD_REQUIREMENTS_MESSAGE } from "@/lib/password-policy";
import OtpCodeInput from "@/components/otp-code-input";
import SweetAlertNotice from "@/components/sweet-alert-notice";

const fieldClass = "mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-4 py-3 text-sm outline-none focus:border-[#9b4e3f]";

export default function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const passwordRequirements = getPasswordRequirements(password);
  const passwordStrong = isPasswordStrong(password);
  const passwordsDoNotMatch = confirmPassword.length > 0 && password !== confirmPassword;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setPending(true);
    const formData = new FormData(event.currentTarget);

    try {
      const password = String(formData.get("password") ?? "");
      if (!codeSent && !isPasswordStrong(password)) {
        throw new Error(PASSWORD_REQUIREMENTS_MESSAGE);
      }
      if (!codeSent && password !== formData.get("confirmPassword")) {
        throw new Error("Konfirmasi kata sandi tidak sama.");
      }

      const response = await fetch(
        codeSent ? "/api/auth/register/verify-code" : "/api/auth/register/request-code",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(codeSent
            ? { email, code: otpCode }
            : {
              name,
              email,
              phone,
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
        router.push(result.redirectTo ?? "/user");
        router.refresh();
      } else {
        setEmail(String(formData.get("email") ?? "").trim().toLowerCase());
        setOtpCode("");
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
      <p className="mt-2 text-sm leading-6 text-[#756e63]">Verifikasi email dengan kode OTP untuk menyelesaikan pendaftaran. Masukkan nomor telepon/WhatsApp yang aktif dan bisa dihubungi.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        {!codeSent ? (
          <>
            <label className="block text-sm font-medium" htmlFor="name">Nama
              <Input id="name" name="name" autoComplete="name" minLength={2} maxLength={120} required value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} />
            </label>
            <label className="block text-sm font-medium" htmlFor="email">Email
              <Input id="email" name="email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} className={fieldClass} />
            </label>
            <label className="block text-sm font-medium" htmlFor="phone">Nomor telepon/WhatsApp
              <Input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={30} required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="08xxxxxxxxxx atau +628xxxxxxxxxx" className={fieldClass} />
            </label>
            <p className="-mt-3 text-xs text-[#827866]">Nomor disimpan dalam format +62. Sistem memeriksa format, tetapi tidak mengirim SMS verifikasi.</p>
            <label className="block text-sm font-medium" htmlFor="password">Kata sandi</label>
            <div className="relative">
              <Input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={8} maxLength={256} required value={password} onChange={(event) => setPassword(event.target.value)} className={`${fieldClass} pr-12`} />
              <Button type="button" variant="ghost" size="icon" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} aria-pressed={showPassword} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full text-[#756e63] hover:bg-[#f8f4ec]">
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </Button>
            </div>
            <div className="rounded-xl bg-[#f8f4ec] p-3">
              <p role="status" className={`text-sm font-semibold ${passwordStrong ? "text-[#46613d]" : "text-[#9b4e3f]"}`}>
                {passwordStrong ? "Strong" : "Weak"}
              </p>
              <ul className="mt-2 grid gap-1 text-xs sm:grid-cols-2">
                {passwordRequirements.map((requirement) => (
                  <li key={requirement.label} className={requirement.met ? "text-[#46613d]" : "text-[#827866]"}>
                    <span aria-hidden="true">{requirement.met ? "✓" : "○"} </span>
                    {requirement.label}
                  </li>
                ))}
              </ul>
            </div>
            <label className="block text-sm font-medium" htmlFor="confirmPassword">Ulangi kata sandi</label>
            <div className="relative">
              <Input id="confirmPassword" name="confirmPassword" type={showConfirmPassword ? "text" : "password"} autoComplete="new-password" minLength={8} maxLength={256} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className={`${fieldClass} pr-12`} />
              <Button type="button" variant="ghost" size="icon" onClick={() => setShowConfirmPassword((visible) => !visible)} aria-label={showConfirmPassword ? "Sembunyikan konfirmasi kata sandi" : "Tampilkan konfirmasi kata sandi"} aria-pressed={showConfirmPassword} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full text-[#756e63] hover:bg-[#f8f4ec]">
                {showConfirmPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </Button>
            </div>
            {passwordsDoNotMatch && <p role="status" className="text-sm text-red-700">Konfirmasi kata sandi tidak sama.</p>}
          </>
        ) : (
          <>
            <p className="rounded-xl bg-[#f8f4ec] p-3 text-sm text-[#756e63]">Masukkan kode OTP 6 digit yang dikirim ke alamat email Anda.</p>
            <p className="text-sm font-medium">Kode OTP</p>
            <OtpCodeInput idPrefix="register-otp" value={otpCode} onChange={setOtpCode} />
          </>
        )}
        {error && <SweetAlertNotice message={error} icon="error" />}
        {message && <SweetAlertNotice message={message} icon="success" />}
        <Button disabled={pending || (!codeSent && !passwordStrong) || (codeSent && otpCode.length !== 6)} className="w-full rounded-full bg-[#a00058] px-5 py-3 font-semibold text-white disabled:opacity-60">
          {pending ? "Memproses..." : codeSent ? "Verifikasi dan buat akun" : "Kirim kode OTP"}
        </Button>
        {codeSent && <Button type="button" variant="outline" onClick={() => { setCodeSent(false); setOtpCode(""); setMessage(""); setError(""); }} className="w-full rounded-full border-[#ded4c2] text-sm text-[#756e63] hover:bg-[#f8f4ec]">Kembali ke pendaftaran</Button>}
      </form>
      <p className="mt-5 text-center text-sm text-[#756e63]">Sudah punya akun? <Link href="/login" className="font-semibold text-[#9b4e3f] underline">Masuk</Link></p>
    </section>
  );
}
