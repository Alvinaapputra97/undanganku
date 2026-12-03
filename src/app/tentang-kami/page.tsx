import Link from "next/link";
import { ArrowRight, Heart, Palette, QrCode, Sparkles, Users } from "lucide-react";

const platformFeatures = [
  {
    icon: Palette,
    title: "Tema yang personal",
    description: "Pilih desain bernuansa Nusantara atau modern, lalu sesuaikan dengan cerita dan acara pasangan.",
  },
  {
    icon: Users,
    title: "Informasi untuk tamu",
    description: "Bagikan tautan undangan, kelola daftar tamu, dan terima konfirmasi kehadiran dalam satu tempat.",
  },
  {
    icon: QrCode,
    title: "Alur acara yang praktis",
    description: "Cantumkan jadwal, lokasi, peta, dan fitur buku tamu digital agar informasi mudah ditemukan.",
  },
];

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-[#f8f4ec] text-[#2d261f]">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 md:px-10">
        <Link href="/" className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-full border border-[#b49a66]/60 bg-white">
            <Heart className="size-4 fill-[#9b4e3f] text-[#9b4e3f]" />
          </span>
          <span className="font-[family-name:var(--font-cormorant)] text-xl font-semibold">Nusantara Wedding</span>
        </Link>
        <Link href="/" className="text-sm text-[#675d51] transition hover:text-[#9b4e3f]">Kembali ke beranda</Link>
      </nav>

      <section className="mx-auto max-w-7xl px-6 pb-16 pt-12 md:px-10 md:pb-24 md:pt-20">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#b49a66]/40 bg-white/70 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-[#766b5a]">
            <Sparkles aria-hidden="true" className="size-3.5 text-[#b49a66]" />
            Profil Nusantara Wedding
          </p>
          <h1 className="mt-6 font-[family-name:var(--font-cormorant)] text-5xl leading-tight font-semibold md:text-7xl">
            Teknologi untuk momen yang bermakna.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-8 text-[#70685d] md:text-lg">
            Nusantara Wedding adalah platform undangan pernikahan digital yang membantu pasangan merancang undangan,
            membagikannya kepada keluarga dan teman, serta mengelola informasi acara dalam satu pengalaman yang mudah digunakan.
          </p>
          <p className="mt-4 max-w-2xl text-base leading-8 text-[#70685d] md:text-lg">
            Kami percaya setiap perayaan punya cerita dan tradisinya sendiri. Karena itu, platform ini memberi ruang untuk
            memilih tema dan menyampaikan detail acara secara personal, dengan inspirasi dari keberagaman budaya Nusantara.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/login" className="inline-flex items-center gap-2 rounded-full bg-[#9b4e3f] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#7c3d34]">
              Mulai buat undangan <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
            <Link href="/#tema" className="rounded-full border border-[#cfc5b5] bg-white/70 px-6 py-3 text-sm font-semibold text-[#514940] transition hover:border-[#9b4e3f]">
              Jelajahi tema
            </Link>
          </div>
        </div>
      </section>

      <section className="border-y border-[#dfd5c4] bg-white/60">
        <div className="mx-auto max-w-7xl px-6 py-14 md:px-10 md:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Yang kami hadirkan</p>
            <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-semibold md:text-5xl">
              Dari memilih desain sampai berbagi kabar bahagia.
            </h2>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {platformFeatures.map(({ icon: Icon, title, description }) => (
              <article key={title} className="rounded-3xl border border-[#dfd5c4] bg-white p-6">
                <span className="grid size-11 place-items-center rounded-2xl bg-[#efe6d7]">
                  <Icon aria-hidden="true" className="size-5 text-[#9b4e3f]" />
                </span>
                <h3 className="mt-5 font-[family-name:var(--font-cormorant)] text-2xl font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#756e63]">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-8 text-sm text-[#756e63] md:px-10">
        <p>Nusantara Wedding · Undangan digital untuk cerita yang istimewa.</p>
        <Link href="/#paket" className="font-semibold text-[#9b4e3f] transition hover:text-[#7c3d34]">Lihat paket</Link>
      </footer>
    </main>
  );
}
