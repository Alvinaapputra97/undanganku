"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { WeddingTheme } from "@/lib/themes";

const themesPerPage = 6;

export default function DemoThemeCarousel({ themes }: { themes: WeddingTheme[] }) {
  const [page, setPage] = useState(0);
  const pageCount = Math.ceil(themes.length / themesPerPage);
  const firstThemeIndex = page * themesPerPage;
  const visibleThemes = themes.slice(firstThemeIndex, firstThemeIndex + themesPerPage);

  if (themes.length === 0) {
    return (
      <p className="mt-6 rounded-2xl border border-[#dfd5c4] bg-white p-5 text-sm text-[#756e63]">
        Demo tema sedang disiapkan. Silakan kembali lagi nanti.
      </p>
    );
  }

  return (
    <div className="mt-7">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#756e63]" aria-live="polite">
          Menampilkan {firstThemeIndex + 1}–{Math.min(firstThemeIndex + themesPerPage, themes.length)} dari {themes.length} tema
          <span className="ml-2 text-xs">· Halaman {page + 1} dari {pageCount}</span>
        </p>
        {pageCount > 1 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              disabled={page === 0}
              aria-label="Halaman tema sebelumnya"
              className="grid size-10 place-items-center rounded-full border border-[#d7cbb7] bg-white text-[#514940] transition hover:border-[#9b4e3f] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))}
              disabled={page === pageCount - 1}
              aria-label="Halaman tema berikutnya"
              className="grid size-10 place-items-center rounded-full border border-[#d7cbb7] bg-white text-[#514940] transition hover:border-[#9b4e3f] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibleThemes.map((theme) => (
          <article key={theme.slug} className="overflow-hidden rounded-3xl border border-[#dfd5c4] bg-white">
            <div
              className={`relative bg-[#eee8de] ${theme.adatKey ? "wi-root aspect-[4/5]" : "aspect-[1.65]"}`}
              data-adat={theme.adatKey ?? undefined}
            >
              <Image
                src={theme.image}
                alt={`Cover tema ${theme.name}`}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                className={theme.adatKey ? "object-contain" : "object-cover"}
              />
            </div>
            <div className="flex items-center justify-between gap-3 p-4">
              <div>
                <h3 className="font-[family-name:var(--font-cormorant)] text-xl font-semibold">{theme.name}</h3>
                <p className="text-xs text-[#827866]">{theme.region}</p>
              </div>
              <Link
                href={`/preview?tema=${encodeURIComponent(theme.slug)}`}
                className="shrink-0 rounded-full bg-[#9b4e3f] px-4 py-2 text-xs font-semibold text-white"
              >
                Lihat demo
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
