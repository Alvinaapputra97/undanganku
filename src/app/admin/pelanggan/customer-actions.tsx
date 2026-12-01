"use client";

import { sessionFetch } from "@/lib/session-fetch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type CustomerSummary = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  inTrash: boolean;
};

async function responseError(response: Response, fallback: string) {
  const body = await response.text();
  if (!body) return fallback;
  try {
    const result = JSON.parse(body) as { error?: string };
    return result.error ?? fallback;
  } catch {
    return fallback;
  }
}

export function CreateCustomerForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await sessionFetch("/api/admin/customers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: values.get("name"),
          email: values.get("email"),
          phone: values.get("phone"),
          password: values.get("password"),
        }),
      });
      if (!response.ok) throw new Error(await responseError(response, "Pelanggan gagal dibuat."));
      form.reset();
      setNotice("Akun pelanggan berhasil dibuat. Email ditandai terverifikasi oleh admin.");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Pelanggan gagal dibuat.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mb-5 rounded-2xl border border-[#dfd5c4] bg-white p-4">
      <h2 className="font-semibold">Tambah akun pelanggan</h2>
      <p className="mt-1 text-xs text-[#827866]">Tidak mengirim OTP. Berikan password awal kepada pelanggan melalui kanal pribadi.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input name="name" required minLength={2} maxLength={120} placeholder="Nama pelanggan" className="rounded-xl border border-[#ded4c2] px-3 py-2.5 text-sm" />
        <Input name="email" type="email" required maxLength={254} placeholder="Email" className="rounded-xl border border-[#ded4c2] px-3 py-2.5 text-sm" />
        <Input name="phone" type="tel" inputMode="tel" required maxLength={30} placeholder="Nomor telepon/WhatsApp" className="rounded-xl border border-[#ded4c2] px-3 py-2.5 text-sm" />
        <Input name="password" type="password" required minLength={12} maxLength={256} autoComplete="new-password" placeholder="Password awal (min. 12 karakter)" className="rounded-xl border border-[#ded4c2] px-3 py-2.5 text-sm" />
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-3 text-sm text-green-800">{notice}</p>}
      <Button disabled={pending} className="mt-3 rounded-full bg-[#9b4e3f] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
        {pending ? "Membuat akun..." : "Buat pelanggan"}
      </Button>
    </form>
  );
}

export function CustomerActions({ customer }: { customer: CustomerSummary }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const response = await sessionFetch(`/api/admin/customers/${customer.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: values.get("name"),
          email: values.get("email"),
          phone: values.get("phone"),
        }),
      });
      if (!response.ok) throw new Error(await responseError(response, "Data pelanggan gagal diperbarui."));
      router.refresh();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Data pelanggan gagal diperbarui.");
    } finally {
      setPending(false);
    }
  }

  async function moveToTrash() {
    if (!window.confirm(`Pindahkan akun ${customer.email} ke trash? Undangan, paket, dan histori tetap tersimpan.`)) return;
    setPending(true);
    setError("");
    try {
      const response = await sessionFetch(`/api/admin/customers/${customer.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await responseError(response, "Pelanggan gagal dipindahkan ke trash."));
      router.refresh();
    } catch (trashError) {
      setError(trashError instanceof Error ? trashError.message : "Pelanggan gagal dipindahkan ke trash.");
    } finally {
      setPending(false);
    }
  }

  async function restore() {
    setPending(true);
    setError("");
    try {
      const response = await sessionFetch(`/api/admin/customers/${customer.id}`, { method: "POST" });
      if (!response.ok) throw new Error(await responseError(response, "Pelanggan gagal dipulihkan."));
      router.refresh();
    } catch (restoreError) {
      setError(restoreError instanceof Error ? restoreError.message : "Pelanggan gagal dipulihkan.");
    } finally {
      setPending(false);
    }
  }

  if (customer.inTrash) {
    return (
      <div className="min-w-48 space-y-2">
        <Button type="button" variant="outline" disabled={pending} onClick={restore} className="rounded-full border-[#d7cbb7] bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-60">
          Pulihkan
        </Button>
        {error && <p role="alert" className="max-w-56 text-xs text-red-700">{error}</p>}
      </div>
    );
  }

  return (
    <div className="min-w-48 space-y-2">
      <details>
        <summary className="cursor-pointer text-xs font-semibold text-[#9b4e3f]">Edit data</summary>
        <form onSubmit={update} className="mt-2 space-y-2">
          <Input name="name" required minLength={2} maxLength={120} defaultValue={customer.name} aria-label="Nama pelanggan" className="w-full rounded-lg border border-[#ded4c2] px-2 py-1.5 text-xs" />
          <Input name="email" type="email" required maxLength={254} defaultValue={customer.email} aria-label="Email pelanggan" className="w-full rounded-lg border border-[#ded4c2] px-2 py-1.5 text-xs" />
          <Input name="phone" type="tel" maxLength={30} defaultValue={customer.phone ?? ""} aria-label="Nomor telepon/WhatsApp pelanggan" placeholder="08... atau +628..." className="w-full rounded-lg border border-[#ded4c2] px-2 py-1.5 text-xs" />
          <Button disabled={pending} className="rounded-full border border-[#d7cbb7] px-3 py-1.5 text-xs font-semibold disabled:opacity-60">Simpan</Button>
        </form>
      </details>
      <Button type="button" variant="outline" disabled={pending} onClick={moveToTrash} className="block rounded-full border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 hover:text-red-800 disabled:opacity-60">
        Pindahkan ke trash
      </Button>
      {error && <p role="alert" className="max-w-56 text-xs text-red-700">{error}</p>}
    </div>
  );
}
