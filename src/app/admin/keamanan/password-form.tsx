"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sessionFetch } from "@/lib/session-fetch";

export default function AdminPasswordForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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
      <label className="block text-sm font-medium text-[#514940]">
        Password saat ini
        <Input
          name="currentPassword"
          type="password"
          required
          maxLength={256}
          autoComplete="current-password"
          className="mt-2 w-full rounded-xl border border-[#ded4c2] px-4 py-3"
        />
      </label>
      <label className="block text-sm font-medium text-[#514940]">
        Password baru
        <Input
          name="newPassword"
          type="password"
          required
          minLength={12}
          maxLength={256}
          autoComplete="new-password"
          className="mt-2 w-full rounded-xl border border-[#ded4c2] px-4 py-3"
        />
        <span className="mt-1 block text-xs font-normal text-[#827866]">Gunakan minimal 12 karakter.</span>
      </label>
      <label className="block text-sm font-medium text-[#514940]">
        Konfirmasi password baru
        <Input
          name="confirmPassword"
          type="password"
          required
          minLength={12}
          maxLength={256}
          autoComplete="new-password"
          className="mt-2 w-full rounded-xl border border-[#ded4c2] px-4 py-3"
        />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="text-sm text-green-800">{notice}</p>}
      <Button disabled={pending} className="rounded-full bg-[#9b4e3f] px-6 py-3 text-sm font-semibold text-white disabled:opacity-60">
        {pending ? "Menyimpan..." : "Ganti password"}
      </Button>
    </form>
  );
}
