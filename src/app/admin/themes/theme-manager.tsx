"use client";

import { sessionFetch } from "@/lib/session-fetch";
import { uploadMediaFile } from "@/lib/client-media-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { MediaStorageProvider, VercelBlobUploadMode } from "@/lib/media-storage-types";
import { confirmAction, showToast } from "@/lib/sweet-alert";
import SweetAlertNotice from "@/components/sweet-alert-notice";
import AdminDeleteButton from "../admin-delete-button";

type ThemeItem = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  previewUrl: string | null;
  isActive: boolean;
  deletedAt: Date | null;
  primaryColor: string;
  secondaryColor: string | null;
  category: { name: string };
};

const fieldClass = "mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#9b4e3f]";

export default function ThemeManager({
  themes,
  mediaStorageProvider,
  vercelBlobUploadMode,
}: {
  themes: ThemeItem[];
  mediaStorageProvider: MediaStorageProvider;
  vercelBlobUploadMode: VercelBlobUploadMode;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [pendingThemeId, setPendingThemeId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const categories = [...new Set(themes.map((theme) => theme.category.name))]
    .sort((first, second) => first.localeCompare(second, "id"));
  const normalizedQuery = searchQuery.trim().toLocaleLowerCase("id-ID");
  const visibleThemes = themes.filter((theme) => {
    const matchesCategory = categoryFilter === "all" || theme.category.name === categoryFilter;
    const searchableText = [theme.name, theme.slug, theme.description, theme.category.name]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase("id-ID");
    return matchesCategory && (!normalizedQuery || searchableText.includes(normalizedQuery));
  });

  async function createTheme(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = event.currentTarget;
    const formData = new FormData(form);
    const file = formData.get("image");

    try {
      let previewUrl = String(formData.get("previewUrl") ?? "").trim() || null;
      if (file instanceof File && file.size > 0) {
        previewUrl = await uploadMediaFile(file, "/api/admin/theme-image", mediaStorageProvider, { vercelBlobUploadMode });
      }

      const response = await sessionFetch("/api/admin/themes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          category: formData.get("category"),
          description: formData.get("description"),
          primaryColor: formData.get("primaryColor"),
          secondaryColor: formData.get("secondaryColor"),
          previewUrl,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Tema gagal disimpan.");
      form.reset();
      void showToast("Tema berhasil ditambahkan.", "success");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Tema gagal disimpan.");
    } finally {
      setPending(false);
    }
  }

  async function toggleTheme(theme: ThemeItem) {
    setError("");
    try {
      const response = await sessionFetch(`/api/admin/themes/${theme.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isActive: !theme.isActive }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Status tema gagal diperbarui.");
      void showToast(theme.isActive ? "Tema berhasil dinonaktifkan." : "Tema berhasil diaktifkan.", "success");
      router.refresh();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Status tema gagal diperbarui.");
    }
  }

  async function saveTheme(event: FormEvent<HTMLFormElement>, theme: ThemeItem) {
    event.preventDefault();
    setError("");
    setPendingThemeId(theme.id);
    const formData = new FormData(event.currentTarget);
    const file = formData.get("image");
    try {
      let previewUrl = String(formData.get("previewUrl") ?? "").trim() || null;
      if (file instanceof File && file.size > 0) {
        previewUrl = await uploadMediaFile(file, "/api/admin/theme-image", mediaStorageProvider, { vercelBlobUploadMode });
      }

      const response = await sessionFetch(`/api/admin/themes/${theme.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          category: formData.get("category"),
          description: formData.get("description"),
          primaryColor: formData.get("primaryColor"),
          secondaryColor: formData.get("secondaryColor"),
          previewUrl,
        }),
      });
      const body = await response.text();
      let result: { error?: string } = {};
      try {
        result = JSON.parse(body) as { error?: string };
      } catch {
        throw new Error("Respons server tidak valid.");
      }
      if (!response.ok) throw new Error(result.error ?? "Tema gagal diperbarui.");
      void showToast("Perubahan tema berhasil disimpan.", "success");
      router.refresh();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Tema gagal diperbarui.");
    } finally {
      setPendingThemeId("");
    }
  }

  async function archiveTheme(theme: ThemeItem) {
    if (!(await confirmAction({
      title: `Arsipkan tema ${theme.name}?`,
      text: "Tema tidak akan muncul untuk pilihan baru.",
      confirmButtonText: "Arsipkan tema",
    }))) return;
    setError("");
    setPendingThemeId(theme.id);
    try {
      const response = await sessionFetch(`/api/admin/themes/${theme.id}`, { method: "DELETE" });
      const body = await response.text();
      let result: { error?: string } = {};
      try {
        result = JSON.parse(body) as { error?: string };
      } catch {
        throw new Error("Respons server tidak valid.");
      }
      if (!response.ok) throw new Error(result.error ?? "Tema gagal diarsipkan.");
      void showToast("Tema berhasil diarsipkan.", "success");
      router.refresh();
    } catch (archiveError) {
      setError(archiveError instanceof Error ? archiveError.message : "Tema gagal diarsipkan.");
    } finally {
      setPendingThemeId("");
    }
  }

  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-5 py-8 lg:grid-cols-[minmax(300px,420px)_1fr]">
      <section className="h-fit rounded-3xl border border-[#dfd5c4] bg-white p-6">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Master tema</p>
        <h1 className="mt-2 font-[family-name:var(--font-cormorant)] text-3xl font-semibold">Tambah tema</h1>
        <form onSubmit={createTheme} className="mt-5 space-y-3">
          <label className="block text-sm">Nama tema<Input name="name" required minLength={2} maxLength={80} className={fieldClass} placeholder="Contoh: Bugis Royal" /></label>
          <label className="block text-sm">Kategori<Input name="category" required minLength={2} maxLength={60} className={fieldClass} placeholder="Contoh: Bugis" /></label>
          <label className="block text-sm">Deskripsi<Textarea name="description" maxLength={500} rows={3} className={fieldClass} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">Warna utama<Input name="primaryColor" type="color" defaultValue="#754638" className={`${fieldClass} h-12 p-1`} /></label>
            <label className="block text-sm">Warna aksen<Input name="secondaryColor" type="color" defaultValue="#c5a36b" className={`${fieldClass} h-12 p-1`} /></label>
          </div>
          <label className="block text-sm">URL gambar (opsional; HTTPS atau path /images/)<Input name="previewUrl" type="text" className={fieldClass} placeholder="https://... atau /images/tema.jpg" /></label>
          <label className="block text-sm">Atau unggah gambar (JPG, PNG, WebP; maks. 5 MB)<Input name="image" type="file" accept="image/jpeg,image/png,image/webp" className={`${fieldClass} file:mr-3 file:rounded-full file:border-0 file:bg-[#f1e8d8] file:px-3 file:py-1.5`} /></label>
          {error && <SweetAlertNotice message={error} icon="error" />}
          <Button disabled={pending} className="w-full rounded-full bg-[#9b4e3f] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">
            {pending ? "Menyimpan tema..." : "Simpan tema"}
          </Button>
        </form>
      </section>

      <section>
        <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Database tema</p>
          <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-3xl font-semibold">Tema terdaftar ({themes.length})</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_240px]">
            <Input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              aria-label="Cari tema berdasarkan nama, adat, slug, atau kategori"
              placeholder="Cari nama tema, adat, atau kategori..."
              className={fieldClass}
            />
            <NativeSelect
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              aria-label="Filter kategori tema"
              className={fieldClass}
            >
              <option value="all">Semua kategori</option>
              {categories.map((category) => <option key={category} value={category}>{category}</option>)}
            </NativeSelect>
          </div>
          <p className="mt-2 text-xs text-[#827866]" aria-live="polite">
            Menampilkan {visibleThemes.length} dari {themes.length} tema.
          </p>
        </div>
        {themes.length === 0 ? (
          <p className="rounded-2xl border border-[#dfd5c4] bg-white p-6 text-sm text-[#756e63]">Belum ada tema. Tambahkan tema pertama melalui formulir.</p>
        ) : visibleThemes.length === 0 ? (
          <p className="rounded-2xl border border-[#dfd5c4] bg-white p-6 text-sm text-[#756e63]">Tidak ada tema yang cocok dengan pencarian atau kategori ini.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {visibleThemes.map((theme) => (
              <article key={theme.id} className="overflow-hidden rounded-3xl border border-[#dfd5c4] bg-white">
                <div className={`relative bg-[#eee8de] ${theme.slug.startsWith("adat-") ? "aspect-[4/5]" : "aspect-[1.7]"}`}>
                  {theme.previewUrl && <Image src={theme.previewUrl} alt={`Gambar tema ${theme.name}`} fill sizes="(max-width: 640px) 100vw, 50vw" unoptimized className={theme.slug.startsWith("adat-") ? "object-contain" : "object-cover"} />}
                </div>
                <div className="flex items-start justify-between gap-3 p-4">
                  <div>
                    <h3 className="font-semibold">{theme.name}</h3>
                    <p className="text-xs text-[#827866]">{theme.category.name} · {theme.slug}</p>
                    {theme.description && <p className="mt-2 text-sm text-[#756e63]">{theme.description}</p>}
                  </div>
                  {theme.deletedAt ? (
                    <span className="shrink-0 rounded-full bg-[#eee8de] px-3 py-1.5 text-xs font-semibold text-[#827866]">Diarsipkan</span>
                  ) : (
                    <Button type="button" onClick={() => toggleTheme(theme)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${theme.isActive ? "bg-[#e2ecdf] text-[#46613d]" : "bg-[#eee8de] text-[#827866]"}`}>
                      {theme.isActive ? "Aktif" : "Nonaktif"}
                    </Button>
                  )}
                </div>
                <div className="border-t border-[#eee8de] px-4 py-3">
                  <a
                    href={`/preview?tema=${encodeURIComponent(theme.slug)}&dari=admin`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex rounded-full bg-[#9b4e3f] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Lihat demo &amp; preview isi undangan
                  </a>
                </div>
                {!theme.deletedAt ? <details className="border-t border-[#eee8de] px-4 py-3">
                  <summary className="cursor-pointer text-xs font-semibold text-[#9b4e3f]">Edit tema / arsipkan / hapus</summary>
                  <form onSubmit={(event) => void saveTheme(event, theme)} className="mt-3 space-y-3">
                    <label className="block text-xs">Nama tema<Input name="name" required minLength={2} maxLength={80} defaultValue={theme.name} className={fieldClass} /></label>
                    <label className="block text-xs">Kategori<Input name="category" required minLength={2} maxLength={60} defaultValue={theme.category.name} className={fieldClass} /></label>
                    <label className="block text-xs">Deskripsi<Textarea name="description" maxLength={500} rows={2} defaultValue={theme.description ?? ""} className={fieldClass} /></label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-xs">Warna utama<Input name="primaryColor" type="color" defaultValue={theme.primaryColor} className={`${fieldClass} h-11 p-1`} /></label>
                      <label className="block text-xs">Warna aksen<Input name="secondaryColor" type="color" defaultValue={theme.secondaryColor ?? theme.primaryColor} className={`${fieldClass} h-11 p-1`} /></label>
                    </div>
                    <label className="block text-xs">URL gambar (HTTPS atau path /images/; kosongkan untuk menghapus)<Input name="previewUrl" type="text" defaultValue={theme.previewUrl ?? ""} className={fieldClass} /></label>
                    <label className="block text-xs">Atau unggah gambar baru (opsional)<Input name="image" type="file" accept="image/jpeg,image/png,image/webp" className={`${fieldClass} file:mr-2 file:rounded-full file:border-0 file:bg-[#f1e8d8] file:px-2 file:py-1`} /></label>
                    <div className="flex flex-wrap gap-2">
                      <Button disabled={pendingThemeId === theme.id} className="rounded-full border border-[#d7cbb7] px-4 py-2 text-xs font-semibold disabled:opacity-60">
                        {pendingThemeId === theme.id ? "Menyimpan..." : "Simpan perubahan"}
                      </Button>
                      <Button type="button" variant="outline" disabled={pendingThemeId === theme.id} onClick={() => void archiveTheme(theme)} className="rounded-full border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 hover:text-red-800 disabled:opacity-60">
                        Arsipkan tema
                      </Button>
                      <AdminDeleteButton
                        endpoint={`/api/admin/records/theme/${encodeURIComponent(theme.id)}`}
                        title={`Hapus tema ${theme.name} secara permanen?`}
                        text="Tema akan dihapus permanen. Undangan yang menggunakannya akan tetap ada tanpa tema."
                        successMessage="Tema berhasil dihapus."
                      />
                    </div>
                  </form>
                </details> : (
                  <div className="border-t border-[#eee8de] px-4 py-3">
                    <AdminDeleteButton
                      endpoint={`/api/admin/records/theme/${encodeURIComponent(theme.id)}`}
                      title={`Hapus tema ${theme.name} secara permanen?`}
                      text="Tema yang diarsipkan ini akan dihapus permanen. Undangan yang menggunakannya akan tetap ada tanpa tema."
                      successMessage="Tema berhasil dihapus."
                    />
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
