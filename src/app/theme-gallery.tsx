"use client";

import { Button } from "@/components/ui/button";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Check,
} from "lucide-react";
import type { WeddingTheme } from "@/lib/themes";

export default function ThemeGallery({ themes }: { themes: WeddingTheme[] }) {
  const [category, setCategory] = useState("Semua");
  const [selectedThemeSlug, setSelectedThemeSlug] = useState(
    themes[0]?.slug ?? "",
  );
  const categories = ["Semua", ...new Set(themes.map((theme) => theme.region))];
  const selectedTheme =
    themes.find((theme) => theme.slug === selectedThemeSlug) ?? themes[0];
  const visibleThemes =
    category === "Semua"
      ? themes
      : themes.filter((theme) => theme.region === category);

  return (
    <section id="tema" className="border-y border-[#dfd5c4] bg-white/50">
      <div className="mx-auto max-w-7xl px-6 py-16 md:px-10">
        <div className="mb-8">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-[#9b4e3f]">
            Tema undangan
          </p>
          <h2 className="font-[family-name:var(--font-cormorant)] text-4xl font-semibold md:text-5xl">
            Pilih nuansa perayaanmu
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#756e63]">
            Pilih tema Nusantara atau modern untuk menentukan tampilan undangan.
            Kamu bisa menggantinya kapan saja.
          </p>
        </div>

        <div
          className="mb-7 flex gap-2 overflow-x-auto pb-2"
          aria-label="Filter kategori tema"
        >
          {categories.map((item) => (
            <Button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              aria-pressed={category === item}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm transition ${
                category === item
                  ? "border-[#9b4e3f] bg-[#9b4e3f] text-white"
                  : "border-[#d7cbb7] bg-white/70 text-[#514940] hover:border-[#9b4e3f]"
              }`}
            >
              {item}
            </Button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleThemes.map((theme) => {
            const isSelected = selectedThemeSlug === theme.slug;

            return (
              <Button
                key={theme.slug}
                type="button"
                onClick={() => setSelectedThemeSlug(theme.slug)}
                aria-pressed={isSelected}
                aria-label={`${isSelected ? "Tema dipilih" : "Pilih tema"} ${theme.name}`}
                className={`group overflow-hidden rounded-3xl border bg-[#faf7f0] p-3 text-left transition hover:-translate-y-1 hover:shadow-lg ${
                  isSelected
                    ? "border-[#9b4e3f] ring-2 ring-[#9b4e3f]/20"
                    : "border-[#dfd5c4]"
                }`}
              >
                <span
                  className={`relative grid aspect-[1.55] place-items-center overflow-hidden rounded-2xl ${theme.adatKey ? "wi-root" : ""}`}
                  data-adat={theme.adatKey ?? undefined}
                  style={theme.adatKey ? undefined : {
                    backgroundImage: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.accentColor})`,
                  }}
                >
                  {theme.adatKey ? (
                    <span
                      className="relative z-10 rounded-full border border-[var(--wi-accent-2)] px-4 py-2 text-sm font-semibold"
                      style={{
                        color: "var(--wi-heading)",
                        backgroundColor: "var(--wi-surface)",
                        fontFamily: "var(--wi-font-display)",
                      }}
                    >
                      {theme.region}
                    </span>
                  ) : (
                    <>
                      <Image
                        src={theme.image}
                        alt=""
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover transition duration-500 group-hover:scale-105"
                      />
                      <span className="absolute inset-0 bg-gradient-to-t from-black/35 to-transparent" />
                    </>
                  )}
                  {isSelected && (
                    <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#7a4036]">
                      <Check className="size-3.5" />
                      Dipilih
                    </span>
                  )}
                </span>
                <span className="flex items-center justify-between gap-3 px-2 pb-2 pt-4">
                  <span>
                    <span className="block font-[family-name:var(--font-cormorant)] text-xl font-semibold">
                      {theme.name}
                    </span>
                    <span className="mt-1 block text-xs text-[#827866]">
                      {theme.region}
                    </span>
                  </span>
                  <span
                    className={`flex shrink-0 items-center gap-1 text-xs font-semibold ${
                      isSelected ? "text-[#9b4e3f]" : "text-[#827866]"
                    }`}
                  >
                    {isSelected ? "Dipilih" : "Pilih"}
                    {isSelected && <Check aria-hidden="true" className="size-3.5" />}
                    {!isSelected && (
                      <ArrowRight aria-hidden="true" className="size-3.5" />
                    )}
                  </span>
                </span>
              </Button>
            );
          })}
        </div>

        {selectedTheme ? (
          <>
            <div
              className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#d8ccb8] bg-[#f7f1e7] p-4 sm:flex-row sm:items-center sm:justify-between"
              aria-live="polite"
            >
              <p className="text-sm text-[#62594e]">
                Tema pilihanmu:{" "}
                <strong className="font-semibold text-[#2d261f]">
                  {selectedTheme.name}
                </strong>
                <span className="text-[#827866]"> · {selectedTheme.region}</span>
              </p>
              <p className="text-xs text-[#827866]">
                Klik tema lain untuk mengganti pilihan.
              </p>
            </div>
            <Link
              href={`/preview?tema=${selectedTheme.slug}`}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#9b4e3f] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#7c3d34]"
            >
              Lihat preview undangan
              <ArrowRight className="size-4" />
            </Link>
          </>
        ) : (
          <p className="rounded-2xl border border-[#d8ccb8] bg-[#f7f1e7] p-5 text-sm text-[#62594e]">
            Belum ada tema aktif. Silakan hubungi admin.
          </p>
        )}
      </div>
    </section>
  );
}
