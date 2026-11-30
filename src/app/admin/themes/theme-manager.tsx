"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type ThemeItem = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  previewUrl: string | null;
  isActive: boolean;
  primaryColor: string;
  secondaryColor: string | null;
  category: { name: string };
};

const fieldClass = "mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#9b4e3f]";

export default function ThemeManager({ themes }: { themes: ThemeItem[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function createTheme(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = event.currentTarget;
    const formData = new FormData(form);
    const file = formData.get("image");

    try {
      if (!(file instanceof File) || file.size === 0) {
        throw new Error("Pilih gambar tema terlebih dahulu.");
      }

      const uploadData = new FormData();
      uploadData.set("file", file);
      const uploadResponse = await fetch("/api/admin/theme-image", {
        method: "POST",
        body: uploadData,
      });
      const uploadResult = await uploadResponse.json();
      if (!uploadResponse.ok) throw new Error(uploadResult.error ?? "Upload gambar gagal.");

      const response = await fetch("/api/admin/themes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          category: formData.get("category"),
          description: formData.get("description"),
          primaryColor: formData.get("primaryColor"),
          secondaryColor: formData.get("secondaryColor"),
          previewUrl: uploadResult.url,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Tema gagal disimpan.");
      form.reset();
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
      const response = await fetch(`/api/admin/themes/${theme.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isActive: !theme.isActive }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Status tema gagal diperbarui.");
      router.refresh();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Status tema gagal diperbarui.");
    }
  }

  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-5 py-8 lg:grid-cols-[minmax(300px,420px)_1fr]">
      <section className="h-fit rounded-3xl border border-[#dfd5c4] bg-white p-6">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Master tema</p>
        <h1 className="mt-2 font-[family-name:var(--font-cormorant)] text-3xl font-semibold">Tambah tema</h1>
        <form onSubmit={createTheme} className="mt-5 space-y-3">
          <label className="block text-sm">Nama tema<input name="name" required minLength={2} maxLength={80} className={fieldClass} placeholder="Contoh: Bugis Royal" /></label>
          <label className="block text-sm">Kategori<input name="category" required minLength={2} maxLength={60} className={fieldClass} placeholder="Contoh: Bugis" /></label>
          <label className="block text-sm">Deskripsi<textarea name="description" maxLength={500} rows={3} className={fieldClass} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">Warna utama<input name="primaryColor" type="color" defaultValue="#754638" className={`${fieldClass} h-12 p-1`} /></label>
            <label className="block text-sm">Warna aksen<input name="secondaryColor" type="color" defaultValue="#c5a36b" className={`${fieldClass} h-12 p-1`} /></label>
          </div>
          <label className="block text-sm">Gambar tema (JPG, PNG, WebP; maks. 5 MB)<input name="image" type="file" accept="image/jpeg,image/png,image/webp" required className={`${fieldClass} file:mr-3 file:rounded-full file:border-0 file:bg-[#f1e8d8] file:px-3 file:py-1.5`} /></label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button disabled={pending} className="w-full rounded-full bg-[#9b4e3f] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">
            {pending ? "Mengunggah dan menyimpan..." : "Simpan tema"}
          </button>
        </form>
      </section>

      <section>
        <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Database tema</p>
          <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-3xl font-semibold">Tema terdaftar ({themes.length})</h2>
        </div>
        {themes.length === 0 ? (
          <p className="rounded-2xl border border-[#dfd5c4] bg-white p-6 text-sm text-[#756e63]">Belum ada tema. Tambahkan tema pertama melalui formulir.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {themes.map((theme) => (
              <article key={theme.id} className="overflow-hidden rounded-3xl border border-[#dfd5c4] bg-white">
                <div className="relative aspect-[1.7] bg-[#eee8de]">
                  {theme.previewUrl && <Image src={theme.previewUrl} alt={`Gambar tema ${theme.name}`} fill sizes="(max-width: 640px) 100vw, 50vw" unoptimized className="object-cover" />}
                </div>
                <div className="flex items-start justify-between gap-3 p-4">
                  <div>
                    <h3 className="font-semibold">{theme.name}</h3>
                    <p className="text-xs text-[#827866]">{theme.category.name} · {theme.slug}</p>
                    {theme.description && <p className="mt-2 text-sm text-[#756e63]">{theme.description}</p>}
                  </div>
                  <button type="button" onClick={() => toggleTheme(theme)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${theme.isActive ? "bg-[#e2ecdf] text-[#46613d]" : "bg-[#eee8de] text-[#827866]"}`}>
                    {theme.isActive ? "Aktif" : "Nonaktif"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
