"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import SweetAlertNotice from "@/components/sweet-alert-notice";

export default function AdminLoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      });
      const body = await response.text();
      let result: { ok?: unknown; error?: unknown } = {};
      if (body) {
        try {
          const parsed: unknown = JSON.parse(body);
          if (parsed && typeof parsed === "object") {
            result = parsed as { ok?: unknown; error?: unknown };
          }
        } catch {
          result = {};
        }
      }
      if (!response.ok) {
        throw new Error(
          typeof result.error === "string" ? result.error : `Login gagal (HTTP ${response.status}).`,
        );
      }
      if (result.ok !== true) throw new Error("Respons login tidak dikenali. Silakan coba kembali.");
      router.push("/admin");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Login gagal.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="w-full max-w-md rounded-3xl border border-[#dfd5c4] bg-white p-8 shadow-xl shadow-[#2d261f]/5">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Panel administrator</p>
      <h1 className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Masuk admin</h1>
      <label className="mt-7 block text-sm font-medium" htmlFor="email">Email</label>
      <Input id="email" name="email" type="email" autoComplete="username" required maxLength={254} className="mt-2 w-full rounded-xl border border-[#ded4c2] px-4 py-3 outline-none focus:border-[#9b4e3f]" />
      <label className="mt-5 block text-sm font-medium" htmlFor="password">Kata sandi</label>
      <div className="relative mt-2">
        <Input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required maxLength={256} className="w-full rounded-xl border border-[#ded4c2] px-4 py-3 pr-12 outline-none focus:border-[#9b4e3f]" />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setShowPassword((visible) => !visible)}
          aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
          aria-pressed={showPassword}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full text-[#756e63] hover:bg-[#f8f4ec]"
        >
          {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </Button>
      </div>
      {error && <SweetAlertNotice message={error} icon="error" />}
      <Button disabled={pending} className="mt-6 w-full rounded-full bg-[#9b4e3f] px-5 py-3 font-semibold text-white disabled:opacity-60">
        {pending ? "Memeriksa..." : "Masuk"}
      </Button>
    </form>
  );
}
