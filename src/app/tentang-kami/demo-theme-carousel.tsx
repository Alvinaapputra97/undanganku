"use client";

/* eslint-disable @next/next/no-img-element -- next/image emits inline styles blocked by this app's CSP nonce. */
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, MapPin, Sparkles } from "lucide-react";
import type { WeddingTheme } from "@/lib/themes";
import type { InvitationDesignType } from "@/lib/invitation-design";

const themesPerPage = 3;

function getDemoImage(theme: WeddingTheme) {
  return theme.name.toLowerCase().includes("tropical")
    ? "/images/tropical-garden.svg"
    : theme.image;
}

export default function DemoThemeCarousel({ themes }: { themes: WeddingTheme[] }) {
  const [page, setPage] = useState(0);
  const [designType, setDesignType] = useState<InvitationDesignType>("ORIGINAL");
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
    <div className="mt-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#756e63]" aria-live="polite">
          Menampilkan {firstThemeIndex + 1}–{Math.min(firstThemeIndex + themesPerPage, themes.length)} dari {themes.length} desain
          <span className="ml-2 text-xs">· Halaman {page + 1} dari {pageCount}</span>
        </p>
        <div role="group" aria-label="Versi demo undangan" className="inline-flex rounded-full border border-[#d7cbb7] bg-white p-1">
          {(["ORIGINAL", "PREMIUM"] as const).map((version) => (
            <button
              key={version}
              type="button"
              onClick={() => setDesignType(version)}
              aria-pressed={designType === version}
              className={`rounded-full px-3 py-2 text-xs font-semibold transition ${
                designType === version ? "bg-[#385a70] text-white" : "text-[#756e63] hover:bg-[#f5f2eb]"
              }`}
            >
              {version === "PREMIUM" ? "Premium" : "Original"}
            </button>
          ))}
        </div>
        {pageCount > 1 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              disabled={page === 0}
              aria-label="Halaman demo sebelumnya"
              className="grid size-10 place-items-center rounded-full border border-[#d7cbb7] bg-white text-[#514940] shadow-sm transition hover:border-[#9b4e3f] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))}
              disabled={page === pageCount - 1}
              aria-label="Halaman demo berikutnya"
              className="grid size-10 place-items-center rounded-full border border-[#d7cbb7] bg-white text-[#514940] shadow-sm transition hover:border-[#9b4e3f] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {visibleThemes.map((theme, index) => (
          <article
            key={theme.slug}
            className="group overflow-hidden rounded-[2rem] border border-[#e4dacb] bg-white shadow-[0_12px_40px_-28px_rgba(54,39,26,0.5)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_-32px_rgba(54,39,26,0.6)]"
          >
            <div className="relative flex min-h-[470px] items-center justify-center overflow-hidden bg-gradient-to-br from-[#faf7f1] via-[#f1e7d6] to-[#f3e8e4] px-5 py-7">
              <img
                src={getDemoImage(theme)}
                alt=""
                aria-hidden="true"
                width={900}
                height={1100}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 size-full scale-110 object-cover opacity-35 blur-xl"
              />
              <div className="absolute inset-0 bg-gradient-to-br from-[#faf7f1]/85 via-[#f1e7d6]/75 to-[#f3e8e4]/85" />
              <div className="absolute left-5 top-5 z-20 flex items-center gap-1.5 rounded-full border border-white/80 bg-white/80 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#756e63] shadow-sm backdrop-blur">
                <Sparkles aria-hidden="true" className="size-3 text-[#a88648]" />
                Demo {designType === "PREMIUM" ? "Premium" : "Original"}
              </div>
              <div
                className={`relative z-10 h-[390px] w-[198px] rounded-[2.35rem] border-[7px] ${
                  designType === "PREMIUM" ? "border-[#385a70] bg-[#385a70]" : "border-[#211e1b] bg-[#211e1b]"
                } p-[3px] shadow-[0_24px_42px_-18px_rgba(27,22,18,0.7)] transition duration-500 group-hover:-rotate-1 group-hover:scale-[1.025]`}
                data-adat={theme.adatKey ?? undefined}
              >
                <div className="relative h-full w-full overflow-hidden rounded-[1.8rem] bg-[#eee8de]">
                  <img
                    src={getDemoImage(theme)}
                    alt={`Tampilan sampul undangan ${theme.name}`}
                    width={560}
                    height={1120}
                    loading="lazy"
                    decoding="async"
                    className={`absolute inset-0 size-full ${theme.adatKey ? "object-contain" : "object-cover"}`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-black/10 to-black/75" />
                  <div className="absolute inset-x-0 top-0 flex justify-center pt-2">
                    <span className="h-4 w-16 rounded-full bg-[#211e1b]" />
                  </div>
                  <div className={`absolute inset-x-3 top-[22%] text-center drop-shadow-md ${designType === "PREMIUM" ? "text-[#fff9e9]" : "text-white"}`}>
                    <p className="text-[8px] uppercase tracking-[0.3em] text-white/85">The Wedding Of</p>
                    <h3 className={`mt-2 font-[family-name:var(--font-cormorant)] text-[25px] leading-[0.9] font-semibold ${designType === "PREMIUM" ? "text-[#f2ddb0]" : ""}`}>
                      Anissa <span className="block text-[20px]">&amp;</span> Hamzah
                    </h3>
                    <div className="mx-auto mt-3 h-px w-9 bg-white/75" />
                    <p className="mt-2 text-[8px] uppercase tracking-[0.2em]">Save The Date</p>
                    <p className="mt-1 text-[9px] font-medium">Sabtu, 12 Desember 2026</p>
                  </div>
                  <div className={`absolute inset-x-3 bottom-5 rounded-xl border px-3 py-2 text-center text-white shadow-lg backdrop-blur-sm ${
                    designType === "PREMIUM" ? "border-[#e6d5aa]/70 bg-[#385a70]/65" : "border-white/35 bg-white/15"
                  }`}>
                    <p className="text-[7px] uppercase tracking-[0.2em] text-white/80">Akad &amp; Resepsi</p>
                    <p className="mt-1 flex items-center justify-center gap-1 text-[8px] font-medium">
                      <MapPin aria-hidden="true" className="size-2.5" />
                      Pendopo Amarta, Yogyakarta
                    </p>
                    <span className="mt-2 inline-flex rounded-full bg-white px-3 py-1 text-[7px] font-bold uppercase tracking-[0.12em] text-[#9b4e3f]">
                      Buka Undangan
                    </span>
                  </div>
                </div>
              </div>
              <span className="absolute bottom-5 right-5 z-20 grid size-9 place-items-center rounded-full border border-white/80 bg-white/80 text-xs font-semibold text-[#756e63] shadow-sm backdrop-blur">
                {String(firstThemeIndex + index + 1).padStart(2, "0")}
              </span>
            </div>

            <div className="p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">{theme.region}</p>
                  <h3 className="mt-1 font-[family-name:var(--font-cormorant)] text-2xl font-semibold text-[#2d261f]">{theme.name}</h3>
                </div>
                {theme.adatKey && (
                  <span className="shrink-0 rounded-full bg-[#f5efe5] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#756e63]">
                    Adat
                  </span>
                )}
              </div>
              <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-[#756e63]">
                {theme.description || "Lihat contoh undangan digital dengan detail acara, galeri, dan konfirmasi kehadiran."}
              </p>
              <Link
                href={`/preview?tema=${encodeURIComponent(theme.slug)}&versi=${designType}`}
                className={`mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-white transition focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  designType === "PREMIUM" ? "bg-[#385a70] hover:bg-[#304d60] focus-visible:outline-[#385a70]" : "bg-[#9b4e3f] hover:bg-[#7c3d34] focus-visible:outline-[#9b4e3f]"
                }`}
              >
                Jelajahi demo
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
