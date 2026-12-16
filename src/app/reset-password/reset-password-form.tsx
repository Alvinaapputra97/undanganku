"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import SweetAlertNotice from "@/components/sweet-alert-notice";

const fieldClass = "mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-4 py-3 text-sm outline-none focus:border-[#9b4e3f]";

export default function ResetPasswordForm({ email, token }: { email: string; token: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");
    if (password !== formData.get("confirmPassword")) {
      setError("Konfirmasi kata sandi tidak sama.");
      setPending(false);
      return;
    }

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, token, password }),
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
      if (!response.ok) throw new Error(result.error ?? `Reset gagal (HTTP ${response.status}).`);
      router.replace(result.redirectTo ?? "/login?reset=success");
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : "Reset password gagal.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="w-full max-w-md rounded-3xl border border-[#dfd5c4] bg-white p-8 shadow-xl shadow-[#2d261f]/5">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Bantuan akun</p>
      <h1 className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Buat password baru</h1>
      <p className="mt-2 text-sm text-[#756e63]">Akun: {email}</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block text-sm font-medium" htmlFor="password">Password baru (minimal 12 karakter)
          <Input id="password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={256} required className={fieldClass} />
        </label>
        <label className="block text-sm font-medium" htmlFor="confirmPassword">Ulangi password baru
          <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={256} required className={fieldClass} />
        </label>
        {error && <SweetAlertNotice message={error} icon="error" />}
        <Button disabled={pending} className="h-12 w-full rounded-xl bg-[#a00058] px-5 font-semibold text-white shadow-sm shadow-[#a00058]/10 transition hover:bg-[#88004a] disabled:opacity-60">
          {pending ? "Menyimpan..." : "Simpan password baru"}
        </Button>
      </form>
      <Link href="/login" className="mt-4 block h-11 w-full rounded-xl border border-[#dfd5c4] px-5 text-center text-sm font-semibold leading-[44px] text-[#756e63] transition hover:border-[#cbbdab] hover:bg-[#f8f4ec] hover:text-[#9b4e3f]">Kembali ke login</Link>
    </section>
  );
}
