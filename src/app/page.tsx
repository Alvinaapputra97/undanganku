import { Suspense } from "react";
import {
  ArrowRight,
  Check,
  Heart,
  LayoutTemplate,
  Palette,
  QrCode,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { getWeddingThemes } from "@/lib/themes";
import DemoThemeCarousel from "./tentang-kami/demo-theme-carousel";
import PublicChatAssistant from "./tentang-kami/public-chat-assistant";
import PublicPricingSection from "./public-pricing-section";
import ContactForm from "./contact-form";
import { getAccountSession } from "@/lib/account-auth";

async function ThemeSection() {
  await connection();
  const themes = await getWeddingThemes();
  return (
    <section id="tema" className="mx-auto max-w-7xl px-6 py-16 md:px-10 md:py-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Demo undangan</p>
          <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Lihat contoh sebelum mulai.</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[#756e63]">
            Preview berisi data contoh agar kamu bisa menjelajahi desain tanpa membuat akun atau mengisi detail acara.
          </p>
        </div>
      </div>
      <DemoThemeCarousel themes={themes} />
    </section>
  );
}

async function HomeContent() {
  await connection();
  const user = await getAccountSession();

  return (
    <main className="min-h-screen overflow-hidden bg-[#f8f4ec] text-[#2d261f]">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 md:px-10">
        <Link href="/" className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-full border border-[#b49a66]/60 bg-white">
            <Heart className="size-4 fill-[#9b4e3f] text-[#9b4e3f]" />
          </span>
          <span className="font-[family-name:var(--font-cormorant)] text-xl font-semibold tracking-wide">
            Satu Moment
          </span>
        </Link>
        <div className="hidden items-center gap-8 text-sm text-[#675d51] md:flex">
          <a href="#tema" className="transition hover:text-[#9b4e3f]">Tema</a>
          <a href="#paket" className="transition hover:text-[#9b4e3f]">Paket</a>
          <a href="#fitur" className="transition hover:text-[#9b4e3f]">Fitur</a>
          <Link href="/tentang-kami" className="transition hover:text-[#9b4e3f]">Tentang kami</Link>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="#hubungi"
            className="rounded-full border border-[#cfc5b5] bg-white/70 px-4 py-2.5 text-xs font-semibold text-[#514940] transition hover:border-[#9b4e3f] sm:text-sm"
          >
            Hubungi kami
          </a>
          <Link href={user ? "/user" : "/login?redirectTo=%2Fuser"} className="rounded-full bg-[#2d261f] px-5 py-2.5 text-sm text-white shadow-lg shadow-[#2d261f]/10">
            {user ? "Dashboard" : "Masuk / Daftar"}
          </Link>
        </div>
      </nav>

      <section className="relative mx-auto grid max-w-7xl items-center gap-10 px-6 pb-20 pt-10 md:px-10 lg:grid-cols-[1.05fr_.95fr] lg:pb-28 lg:pt-16">
        <div className="relative z-10">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#b49a66]/40 bg-white/70 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#766b5a]">
            <Sparkles className="size-3.5 text-[#b49a66]" />
            Undangan untuk setiap adat
          </div>
          <h1 className="max-w-3xl font-[family-name:var(--font-cormorant)] text-5xl leading-[0.95] font-semibold tracking-tight md:text-7xl lg:text-[5.5rem]">
            Rayakan cinta dengan{" "}
            <em className="font-medium text-[#9b4e3f]">keindahan Nusantara.</em>
          </h1>
          <p className="mt-7 max-w-xl text-base leading-7 text-[#70685d] md:text-lg">
            Buat undangan pernikahan digital yang elegan, personal, dan penuh makna.
            Pilih tema adat, kelola tamu, dan bagikan dalam hitungan menit.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link href="/user" className="flex items-center gap-2 rounded-full bg-[#9b4e3f] px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-[#9b4e3f]/20 transition hover:-translate-y-0.5">
              Buat Undangan
              <ArrowRight className="size-4" />
            </Link>
            <a href="#tema" className="rounded-full border border-[#cfc5b5] bg-white/60 px-6 py-3.5 text-sm font-semibold text-[#514940]">
              Lihat Tema
            </a>
          </div>
          <div className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm text-[#716858]">
            {["Tanpa kartu kredit", "RSVP & tamu personal", "Siap dibagikan"].map((item) => (
              <span key={item} className="flex items-center gap-2">
                <span className="grid size-5 place-items-center rounded-full bg-[#dfe8d8]">
                  <Check className="size-3 text-[#5f7255]" />
                </span>
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[520px] lg:mr-0">
          <div className="absolute -inset-10 rounded-full bg-[#e8dcc7]/50 blur-3xl" />
          <div className="relative rounded-[2.2rem] border border-[#d8ccb8] bg-[#f1eadc] p-3 shadow-[0_30px_80px_rgba(73,58,39,.14)]">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[1.7rem] bg-[#7d3d36]">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#c79c70_0%,#9b5d50_38%,#65352f_100%)]" />
              <div className="absolute inset-x-0 top-0 h-32 border-b border-white/10 opacity-70" style={{ backgroundImage: "repeating-linear-gradient(45deg, transparent 0 14px, rgba(255,255,255,.09) 14px 15px)" }} />
              <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center text-[#fffaf1]">
                <p className="mb-8 text-[10px] uppercase tracking-[0.5em]">The Wedding of</p>
                <div className="rounded-full border border-[#dac49d]/70 p-2">
                  <div className="grid size-36 place-items-center rounded-full border border-[#dac49d]/40 bg-[#6e3933]/30 text-center backdrop-blur-sm">
                    <div>
                      <p className="font-[family-name:var(--font-cormorant)] text-4xl leading-none">Andi</p>
                      <p className="my-1 text-xs">&amp;</p>
                      <p className="font-[family-name:var(--font-cormorant)] text-4xl leading-none">Siti</p>
                    </div>
                  </div>
                </div>
                <p className="mt-8 font-[family-name:var(--font-cormorant)] text-lg">Sabtu, 12 Desember 2026</p>
                <p className="mt-2 text-[10px] uppercase tracking-[0.25em] text-[#eadbc1]">Yogyakarta</p>
              </div>
            </div>
          </div>
          <div className="absolute -bottom-5 -left-3 rounded-2xl border border-white/80 bg-white/95 p-3 shadow-xl md:-left-10">
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-xl bg-[#f1e8d8]">
                <QrCode className="size-5 text-[#9b4e3f]" />
              </div>
              <div>
                <p className="text-xs text-[#918679]">Undangan personal</p>
                <p className="text-sm font-semibold">Siap dibagikan</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Suspense
        fallback={
          <section id="tema" className="border-y border-[#dfd5c4] bg-white/50 px-6 py-16 text-center text-sm text-[#756e63]">
            Memuat tema dari database...
          </section>
        }
      >
        <ThemeSection />
      </Suspense>

      <section id="fitur" className="mx-auto max-w-7xl px-6 py-20 md:px-10">
        <div className="grid gap-10 md:grid-cols-3">
          {[
            { icon: LayoutTemplate, title: "Editor mudah", text: "Susun informasi, foto, acara, dan musik dari satu halaman." },
            { icon: Users, title: "Kelola tamu", text: "Catat kunjungan, konfirmasi kehadiran, dan kirim link personal." },
            { icon: Palette, title: "Desain bermakna", text: "Tema budaya yang dirancang elegan dan tetap menghormati adat." },
          ].map((feature) => (
            <div key={feature.title} className="rounded-3xl border border-[#ded4c2] bg-white/55 p-7">
              <span className="grid size-11 place-items-center rounded-2xl bg-[#efe6d7]">
                <feature.icon className="size-5 text-[#9b4e3f]" />
              </span>
              <h3 className="mt-5 font-[family-name:var(--font-cormorant)] text-2xl font-semibold">{feature.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#756e63]">{feature.text}</p>
            </div>
          ))}
        </div>
      </section>
      <Suspense fallback={<section id="paket" className="px-6 py-16 text-center text-sm text-[#756e63]">Memuat daftar paket...</section>}>
        <PublicPricingSection />
      </Suspense>
      <section id="hubungi" className="border-t border-[#dfd5c4] bg-white/60 px-6 py-16 md:px-10 md:py-20">
        <div className="mx-auto max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Hubungi kami</p>
          <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Ada yang ingin ditanyakan?</h2>
          <p className="mt-2 text-sm leading-6 text-[#756e63]">Kirim nama, email, dan keluhan atau pertanyaanmu. Tim kami akan menindaklanjutinya.</p>
          <ContactForm />
        </div>
      </section>
      <footer className="border-t border-[#dfd5c4] bg-white/60 px-6 py-8 text-center text-sm text-[#756e63]">
        Satu Moment · Undangan digital untuk cerita yang istimewa.
        <Link href="/tentang-kami" className="ml-2 font-semibold text-[#9b4e3f]">Tentang kami</Link>
        <a href="#hubungi" className="ml-2 font-semibold text-[#9b4e3f]">Hubungi kami</a>
      </footer>
      <PublicChatAssistant />
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center text-sm text-[#756e63]">Memuat halaman...</main>}>
      <HomeContent />
    </Suspense>
  );
}
