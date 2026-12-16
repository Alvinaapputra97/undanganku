"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sessionFetch } from "@/lib/session-fetch";
import { confirmAction, showToast } from "@/lib/sweet-alert";
import SweetAlertNotice from "@/components/sweet-alert-notice";
import AdminDeleteButton from "../admin-delete-button";

type ManagedUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  deleted: boolean;
};

async function responseError(response: Response, fallback: string) {
  try {
    const body = await response.json() as { error?: unknown };
    return typeof body.error === "string" ? body.error : fallback;
  } catch {
    return fallback;
  }
}

export function UserActions({ user }: { user: ManagedUser }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(
    event: FormEvent<HTMLFormElement>,
    request: (values: FormData) => Promise<Response>,
    fallback: string,
    success: string,
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await request(new FormData(form));
      if (!response.ok) throw new Error(await responseError(response, fallback));
      setNotice(success);
      router.refresh();
      if (success.startsWith("Password")) form.reset();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : fallback);
    } finally {
      setPending(false);
    }
  }

  async function archive() {
    if (!(await confirmAction({
      title: `Nonaktifkan akun ${user.email}?`,
      text: "Data terkait tetap disimpan.",
      confirmButtonText: "Nonaktifkan akun",
    }))) return;
    setPending(true);
    setError("");
    try {
      const response = await sessionFetch(`/api/admin/customers/${user.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await responseError(response, "Akun gagal dinonaktifkan."));
      void showToast("Akun berhasil dinonaktifkan.", "success");
      router.refresh();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Akun gagal dinonaktifkan.");
    } finally {
      setPending(false);
    }
  }

  async function restore() {
    setPending(true);
    setError("");
    try {
      const response = await sessionFetch(`/api/admin/customers/${user.id}`, { method: "POST" });
      if (!response.ok) throw new Error(await responseError(response, "Akun gagal dipulihkan."));
      void showToast("Akun berhasil dipulihkan.", "success");
      router.refresh();
    } catch (restoreError) {
      setError(restoreError instanceof Error ? restoreError.message : "Akun gagal dipulihkan.");
    } finally {
      setPending(false);
    }
  }

  if (user.deleted) {
    return (
      <div className="min-w-52 space-y-2">
        <Button type="button" variant="outline" disabled={pending} onClick={restore} className="rounded-full border-[#d7cbb7] px-3 py-1.5 text-xs">
          Pulihkan akun
        </Button>
        <AdminDeleteButton
          endpoint={`/api/admin/records/customer/${encodeURIComponent(user.id)}`}
          title={`Hapus akun ${user.email} secara permanen?`}
          text="Akun, undangan, langganan, dan transaksi lokal milik pelanggan ini akan dihapus permanen. Ini tidak membatalkan atau mengembalikan dana di penyedia pembayaran."
          successMessage="Akun pelanggan dan data terkait berhasil dihapus."
        />
        {error && <SweetAlertNotice message={error} icon="error" />}
      </div>
    );
  }

  return (
    <div className="min-w-52 space-y-3">
      <details>
        <summary className="cursor-pointer text-xs font-semibold text-[#9b4e3f]">Edit data pengguna</summary>
        <form
          onSubmit={(event) => submit(event, (values) => sessionFetch(`/api/admin/customers/${user.id}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              name: values.get("name"),
              email: values.get("email"),
              phone: values.get("phone"),
            }),
          }), "Data pengguna gagal diperbarui.", "Data pengguna berhasil diperbarui.")}
          className="mt-2 space-y-2"
        >
          <Input name="name" required minLength={2} maxLength={120} defaultValue={user.name} aria-label="Nama pengguna" className="w-full rounded-lg border border-[#ded4c2] px-2 py-1.5 text-xs" />
          <Input name="email" type="email" required maxLength={254} defaultValue={user.email} aria-label="Email pengguna" className="w-full rounded-lg border border-[#ded4c2] px-2 py-1.5 text-xs" />
          <Input name="phone" type="tel" maxLength={30} defaultValue={user.phone ?? ""} aria-label="WhatsApp pengguna" className="w-full rounded-lg border border-[#ded4c2] px-2 py-1.5 text-xs" />
          <Button disabled={pending} className="rounded-full border border-[#d7cbb7] px-3 py-1.5 text-xs">
            Simpan data
          </Button>
        </form>
      </details>

      <details>
        <summary className="cursor-pointer text-xs font-semibold text-[#9b4e3f]">Atur password baru</summary>
        <form
          onSubmit={(event) => submit(event, (values) => sessionFetch(`/api/admin/users/${user.id}/password`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ password: values.get("password") }),
          }), "Password gagal diperbarui.", "Password baru berhasil disimpan.")}
          className="mt-2 space-y-2"
        >
          <Input name="password" type="password" required minLength={12} maxLength={256} autoComplete="new-password" placeholder="Password baru (min. 12 karakter)" aria-label="Password baru" className="w-full rounded-lg border border-[#ded4c2] px-2 py-1.5 text-xs" />
          <Button disabled={pending} className="rounded-full border border-[#d7cbb7] px-3 py-1.5 text-xs">
            Simpan password baru
          </Button>
        </form>
      </details>

      <Button type="button" variant="outline" disabled={pending} onClick={archive} className="rounded-full border-red-200 px-3 py-1.5 text-xs text-red-700 hover:bg-red-50">
        Nonaktifkan akun
      </Button>
      <AdminDeleteButton
        endpoint={`/api/admin/records/customer/${encodeURIComponent(user.id)}`}
        title={`Hapus akun ${user.email} secara permanen?`}
        text="Akun, undangan, langganan, dan transaksi lokal milik pelanggan ini akan dihapus permanen. Ini tidak membatalkan atau mengembalikan dana di penyedia pembayaran."
        successMessage="Akun pelanggan dan data terkait berhasil dihapus."
      />
      {error && <SweetAlertNotice message={error} icon="error" />}
      {notice && <SweetAlertNotice message={notice} icon="success" />}
    </div>
  );
}
