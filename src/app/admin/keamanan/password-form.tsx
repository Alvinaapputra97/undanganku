"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sessionFetch } from "@/lib/session-fetch";
import SweetAlertNotice from "@/components/sweet-alert-notice";

export default function AdminPasswordForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [visiblePasswords, setVisiblePasswords] = useState({
    currentPassword: false,
    newPassword: false,
    confirmPassword: false,
  });

  function togglePasswordVisibility(field: keyof typeof visiblePasswords) {
    setVisiblePasswords((current) => ({ ...current, [field]: !current[field] }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const newPassword = String(values.get("newPassword") ?? "");
    const confirmPassword = String(values.get("confirmPassword") ?? "");
    if (newPassword !== confirmPassword) {
      setError("Konfirmasi password baru tidak cocok.");
      return;
    }

    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await sessionFetch("/api/admin/account/password", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          currentPassword: values.get("currentPassword"),
          newPassword,
        }),
      });
      if (!response.ok) {
        const result = await response.json() as { error?: unknown };
        throw new Error(typeof result.error === "string" ? result.error : "Password admin gagal diperbarui.");
      }

      form.reset();
      setNotice("Password berhasil diganti. Sesi admin lain telah dicabut.");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Password admin gagal diperbarui.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-3xl border border-[#dfd5c4] bg-white p-5 shadow-sm sm:p-7">
      <div>
        <label htmlFor="currentPassword" className="block text-sm font-medium text-[#514940]">Password saat ini</label>
        <div className="relative mt-2">
          <Input
            id="currentPassword"
            name="currentPassword"
            type={visiblePasswords.currentPassword ? "text" : "password"}
            required
            maxLength={256}
            autoComplete="current-password"
            className="w-full rounded-xl border border-[#ded4c2] px-4 py-3 pr-12"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => togglePasswordVisibility("currentPassword")}
            aria-label={visiblePasswords.currentPassword ? "Sembunyikan password saat ini" : "Tampilkan password saat ini"}
            aria-pressed={visiblePasswords.currentPassword}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full text-[#756e63] hover:bg-[#f8f4ec]"
          >
            {visiblePasswords.currentPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </Button>
        </div>
      </div>
      <div>
        <label htmlFor="newPassword" className="block text-sm font-medium text-[#514940]">Password baru</label>
        <div className="relative mt-2">
          <Input
            id="newPassword"
            name="newPassword"
            type={visiblePasswords.newPassword ? "text" : "password"}
            required
            minLength={12}
            maxLength={256}
            autoComplete="new-password"
            className="w-full rounded-xl border border-[#ded4c2] px-4 py-3 pr-12"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => togglePasswordVisibility("newPassword")}
            aria-label={visiblePasswords.newPassword ? "Sembunyikan password baru" : "Tampilkan password baru"}
            aria-pressed={visiblePasswords.newPassword}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full text-[#756e63] hover:bg-[#f8f4ec]"
          >
            {visiblePasswords.newPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </Button>
        </div>
        <span className="mt-1 block text-xs font-normal text-[#827866]">Gunakan minimal 12 karakter.</span>
      </div>
      <div>
        <label htmlFor="confirmPassword" className="block text-sm font-medium text-[#514940]">Konfirmasi password baru</label>
        <div className="relative mt-2">
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type={visiblePasswords.confirmPassword ? "text" : "password"}
            required
            minLength={12}
            maxLength={256}
            autoComplete="new-password"
            className="w-full rounded-xl border border-[#ded4c2] px-4 py-3 pr-12"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => togglePasswordVisibility("confirmPassword")}
            aria-label={visiblePasswords.confirmPassword ? "Sembunyikan konfirmasi password" : "Tampilkan konfirmasi password"}
            aria-pressed={visiblePasswords.confirmPassword}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full text-[#756e63] hover:bg-[#f8f4ec]"
          >
            {visiblePasswords.confirmPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </Button>
        </div>
      </div>
      {error && <SweetAlertNotice message={error} icon="error" />}
      {notice && <SweetAlertNotice message={notice} icon="success" />}
      <Button disabled={pending} className="rounded-full bg-[#9b4e3f] px-6 py-3 text-sm font-semibold text-white disabled:opacity-60">
        {pending ? "Menyimpan..." : "Ganti password"}
      </Button>
    </form>
  );
}
