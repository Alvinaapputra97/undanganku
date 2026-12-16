"use client";

import { sessionFetch } from "@/lib/session-fetch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import SweetAlertNotice from "@/components/sweet-alert-notice";
import AdminDeleteButton from "../admin-delete-button";

type CustomerOption = { id: string; name: string; email: string };
type ThemeOption = { id: string; name: string };
type InvitationRow = {
  id: string;
  title: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  owner: { name: string; email: string };
  theme: { id: string; name: string } | null;
};

async function errorMessage(response: Response, fallback: string) {
  const body = await response.text();
  if (!body) return fallback;
  try {
    return (JSON.parse(body) as { error?: string }).error ?? fallback;
  } catch {
    return fallback;
  }
}

export default function InvitationManager({
  invitations,
  customers,
  themes,
}: {
  invitations: InvitationRow[];
  customers: CustomerOption[];
  themes: ThemeOption[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fieldClass = "w-full rounded-xl border border-[#ded4c2] bg-white px-3 py-2.5 text-sm";

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setPending("create");
    setError("");
    setNotice("");
    try {
      const response = await sessionFetch("/api/admin/invitations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: values.get("title"),
          ownerId: values.get("ownerId"),
          themeId: values.get("themeId") || null,
        }),
      });
      if (!response.ok) throw new Error(await errorMessage(response, "Undangan gagal dibuat."));
      form.reset();
      setNotice("Undangan draft berhasil dibuat.");
      router.refresh();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Undangan gagal dibuat.");
    } finally {
      setPending("");
    }
  }

  async function update(event: FormEvent<HTMLFormElement>, invitation: InvitationRow) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setPending(invitation.id);
    setError("");
    setNotice("");
    try {
      const response = await sessionFetch(`/api/admin/invitations/${invitation.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: values.get("title"),
          themeId: values.get("themeId") || null,
          status: values.get("status"),
        }),
      });
      if (!response.ok) throw new Error(await errorMessage(response, "Undangan gagal diperbarui."));
      setNotice(`${invitation.title} berhasil diperbarui.`);
      router.refresh();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Undangan gagal diperbarui.");
    } finally {
      setPending("");
    }
  }

  return (
    <div>
      {error && <SweetAlertNotice message={error} icon="error" />}
      {notice && <SweetAlertNotice message={notice} icon="success" />}
      <form onSubmit={create} className="mt-5 grid gap-3 rounded-2xl border border-[#dfd5c4] bg-white p-4 md:grid-cols-2 lg:grid-cols-4">
        <Input name="title" required minLength={2} maxLength={120} placeholder="Nama acara" className={fieldClass} />
        <NativeSelect name="ownerId" required defaultValue="" className={fieldClass}>
          <option value="" disabled>Pilih pemilik pelanggan</option>
          {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name} · {customer.email}</option>)}
        </NativeSelect>
        <NativeSelect name="themeId" defaultValue="" className={fieldClass}>
          <option value="">Tanpa tema</option>
          {themes.map((theme) => <option key={theme.id} value={theme.id}>{theme.name}</option>)}
        </NativeSelect>
        <Button disabled={pending === "create" || customers.length === 0} className="rounded-full bg-[#9b4e3f] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
          {pending === "create" ? "Membuat..." : "Buat undangan draft"}
        </Button>
        {customers.length === 0 && <p className="text-xs text-[#8b6723] md:col-span-2 lg:col-span-4">Buat akun pelanggan terlebih dahulu.</p>}
      </form>

      <section className="mt-4 overflow-x-auto rounded-2xl border border-[#dfd5c4] bg-white">
        <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
          <thead className="bg-[#f5efe5] text-xs uppercase tracking-wide text-[#756e63]">
            <tr><th className="px-4 py-3">Acara</th><th className="px-4 py-3">Pemilik</th><th className="px-4 py-3">Tema</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Aksi</th></tr>
          </thead>
          <tbody className="divide-y divide-[#eee8de]">
            {invitations.map((invitation) => (
              <tr key={invitation.id} className="align-top">
                <td className="px-4 py-4">
                  <p className="font-medium">{invitation.title}</p>
                  <p className="mt-1 text-xs text-[#827866]">/undangan/{invitation.slug}</p>
                  {invitation.status === "PUBLISHED" && <a className="mt-1 inline-block text-xs text-[#9b4e3f] underline" href={`/undangan/${invitation.slug}`} target="_blank" rel="noreferrer">Buka undangan</a>}
                </td>
                <td className="px-4 py-4"><p>{invitation.owner.name}</p><p className="mt-1 text-xs text-[#827866]">{invitation.owner.email}</p></td>
                <td className="px-4 py-4">{invitation.theme?.name ?? "Tanpa tema"}</td>
                <td className="px-4 py-4">{invitation.status === "PUBLISHED" ? "Tayang" : invitation.status === "DRAFT" ? "Draft" : "Diarsipkan"}</td>
                <td className="px-4 py-4">
                  <details>
                    <summary className="cursor-pointer text-xs font-semibold text-[#9b4e3f]">Edit / arsip / hapus</summary>
                    <form onSubmit={(event) => void update(event, invitation)} className="mt-3 grid min-w-64 gap-2">
                      <Input name="title" required minLength={2} maxLength={120} defaultValue={invitation.title} className={fieldClass} />
                      <NativeSelect name="themeId" defaultValue={invitation.theme?.id ?? ""} className={fieldClass}>
                        <option value="">Tanpa tema</option>
                        {themes.map((theme) => <option key={theme.id} value={theme.id}>{theme.name}</option>)}
                      </NativeSelect>
                      <NativeSelect name="status" defaultValue={invitation.status} className={fieldClass}>
                        <option value="DRAFT">Draft</option>
                        <option value="PUBLISHED">Tayang</option>
                        <option value="ARCHIVED">Arsipkan</option>
                      </NativeSelect>
                      <Button disabled={pending === invitation.id} className="rounded-full border border-[#d7cbb7] px-3 py-1.5 text-xs font-semibold disabled:opacity-60">{pending === invitation.id ? "Menyimpan..." : "Simpan"}</Button>
                    </form>
                    <div className="mt-3">
                      <AdminDeleteButton
                        endpoint={`/api/admin/records/invitation/${encodeURIComponent(invitation.id)}`}
                        title={`Hapus undangan "${invitation.title}" secara permanen?`}
                        text="Seluruh konten undangan, daftar tamu, check-in, RSVP, dan entri buku tamu yang terhubung akan ikut dihapus."
                        successMessage="Undangan dan data terkait berhasil dihapus."
                      />
                    </div>
                  </details>
                </td>
              </tr>
            ))}
            {invitations.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-[#827866]">Belum ada undangan.</td></tr>}
          </tbody>
        </table>
      </section>
      <p className="mt-3 text-xs text-[#827866]">Mengarsipkan undangan mempertahankan data serta tautan; slug publik tidak dapat diubah dari dashboard admin.</p>
    </div>
  );
}
