import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowRight, Heart, MapPin, Palette, QrCode, Users } from "lucide-react";
import { and, asc, desc, eq, gt } from "drizzle-orm";
import { getPlanPrice } from "@/lib/plan-pricing";
import { db } from "@/lib/db";
import { subscriptionPlans, subscriptions } from "@/lib/db/schema";
import { getWeddingThemes } from "@/lib/themes";
import { getAccountSession } from "@/lib/account-auth";
import { isMidtransEnabled } from "@/lib/integration-settings";
import PricingPlanCards from "./pricing-plan-cards";
import DemoThemeCarousel from "./demo-theme-carousel";

const services = [
  {
    icon: Palette,
    title: "Tema bernuansa Nusantara",
    description: "Pilihan desain digital yang terinspirasi ragam budaya dan bisa disesuaikan dengan acara.",
  },
  {
    icon: Users,
    title: "Pengelolaan tamu",
    description: "Atur daftar tamu personal, tautan undangan, konfirmasi kehadiran, dan ucapan dalam satu tempat.",
  },
  {
    icon: QrCode,
    title: "Buku tamu digital",
    description: "Gunakan QR untuk membantu pencatatan kehadiran di acara dengan alur yang praktis.",
  },
];

async function PricingSection() {
  await connection();
  const now = new Date();
  const [plans, user, midtransEnabled] = await Promise.all([
    db.select().from(subscriptionPlans)
      .where(and(eq(subscriptionPlans.isActive, true), gt(subscriptionPlans.price, 0)))
      .orderBy(asc(subscriptionPlans.guestLimit), asc(subscriptionPlans.interval)),
    getAccountSession(),
    isMidtransEnabled(),
  ]);
  const activeSubscription = user
    ? await db.query.subscriptions.findFirst({
        where: and(
          eq(subscriptions.userId, user.id),
          eq(subscriptions.isActive, true),
          gt(subscriptions.endsAt, now),
        ),
        with: { plan: { columns: { name: true } } },
        orderBy: [desc(subscriptions.endsAt)],
      })
    : null;
  const planCards = plans.map((plan) => {
    const pricing = getPlanPrice(plan, now);
    const promoStatus: "none" | "active" | "upcoming" | "ended" =
      !plan.discountType || plan.discountValue === null
        ? "none"
        : plan.discountStartsAt && plan.discountStartsAt > now
          ? "upcoming"
          : plan.discountEndsAt && plan.discountEndsAt <= now
            ? "ended"
            : "active";
    return {
      id: plan.id,
      name: plan.name,
      description: plan.description,
      price: plan.price,
      currency: plan.currency,
      interval: plan.interval,
      guestLimit: plan.guestLimit,
      invitationLimit: plan.invitationLimit,
      effectivePrice: pricing.price,
      discountActive: pricing.discountActive,
      originalPrice: pricing.originalPrice,
      discountAmount: pricing.discountAmount,
      discountStartsAt: plan.discountStartsAt?.toISOString() ?? null,
      discountEndsAt: plan.discountEndsAt?.toISOString() ?? null,
      promoStatus,
    };
  });

  return (
    <section id="paket" className="border-y border-[#dfd5c4] bg-white/60">
      <div className="mx-auto max-w-7xl px-6 py-16 md:px-10 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Paket berlangganan</p>
            <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Pilih kapasitas yang sesuai.</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[#756e63]">Paket 100, 200, dan 500 undangan tamu tersedia bulanan maupun tahunan.</p>
          </div>
          <Link href={user ? "/akun" : "/login?redirectTo=%2Ftentang-kami"} className="rounded-full border border-[#d7cbb7] bg-white px-5 py-3 text-sm font-semibold">
            {user ? "Dashboard pelanggan" : "Masuk untuk berlangganan"}
          </Link>
        </div>
        {activeSubscription ? (
          <div className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#d9e4d3] bg-[#f1f6ee] p-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#52644b]">Paket sudah aktif</p>
              <p className="mt-1 font-[family-name:var(--font-cormorant)] text-2xl font-semibold text-[#334c2c]">{activeSubscription.plan.name}</p>
              <p className="mt-1 text-sm text-[#52644b]">Lanjutkan langsung ke pengisian undangan tanpa memilih paket lagi.</p>
            </div>
            <Link href="/akun" className="rounded-full bg-[#9b4e3f] px-5 py-3 text-sm font-semibold text-white">
              Isi undangan
            </Link>
          </div>
        ) : planCards.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-[#dfd5c4] bg-white p-5 text-sm text-[#756e63]">Paket sedang disiapkan. Silakan kembali lagi nanti.</p>
        ) : (
          <PricingPlanCards plans={planCards} authenticated={Boolean(user)} midtransEnabled={midtransEnabled} />
        )}
      </div>
    </section>
  );
}

async function DemoSection() {
  await connection();
  const themes = await getWeddingThemes();

  return (
    <section className="mx-auto max-w-7xl px-6 py-16 md:px-10 md:py-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Demo undangan</p>
          <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Lihat contoh tanpa mengisi undangan.</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[#756e63]">
            Preview berisi data contoh, jadi kamu bisa melihat tampilan undangan sebelum membuat akun atau mengisi detail acara.
          </p>
        </div>
      </div>
      <DemoThemeCarousel themes={themes} />
    </section>
  );
}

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
        <Link href="/" className="text-sm text-[#675d51] hover:text-[#9b4e3f]">Kembali ke beranda</Link>
      </nav>

      <section className="mx-auto max-w-7xl px-6 pb-16 pt-12 md:px-10 md:pb-24 md:pt-20">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Tentang kami</p>
          <h1 className="mt-4 font-[family-name:var(--font-cormorant)] text-5xl leading-tight font-semibold md:text-7xl">
            Merayakan cerita cinta dengan sentuhan Nusantara.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-8 text-[#70685d] md:text-lg">
            Nusantara Wedding adalah platform undangan pernikahan digital untuk membantu pasangan merancang undangan,
            membagikannya kepada tamu, dan mengelola informasi acara dalam satu pengalaman yang mudah digunakan.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/login" className="inline-flex items-center gap-2 rounded-full bg-[#9b4e3f] px-6 py-3 text-sm font-semibold text-white">
              Mulai buat undangan <ArrowRight className="size-4" />
            </Link>
            <Link href="/#tema" className="rounded-full border border-[#cfc5b5] bg-white/70 px-6 py-3 text-sm font-semibold text-[#514940]">
              Jelajahi tema
            </Link>
          </div>
        </div>
      </section>

      <Suspense fallback={<section className="px-6 py-16 text-center text-sm text-[#756e63]">Memuat demo undangan...</section>}>
        <DemoSection />
      </Suspense>

      <section className="border-y border-[#dfd5c4] bg-white/60">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-[.8fr_1.2fr] md:px-10 md:py-20">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Profil perusahaan</p>
            <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Teknologi untuk momen yang bermakna.</h2>
          </div>
          <div className="space-y-5 text-sm leading-7 text-[#70685d] md:text-base">
            <p>
              Kami menghadirkan cara yang lebih praktis untuk menyampaikan kabar bahagia. Pasangan dapat memilih tema,
              mengisi detail acara, menambahkan foto dan lokasi, lalu membagikan tautan undangan kepada keluarga dan teman.
            </p>
            <p>
              Setiap acara punya cerita dan tradisinya sendiri. Karena itu, Nusantara Wedding dirancang untuk memberi
              ruang bagi personalisasi, sambil menjaga informasi undangan tetap mudah ditemukan oleh para tamu.
            </p>
            <div className="flex items-start gap-3 rounded-2xl border border-[#e7ddcd] bg-[#fbf8f2] p-4">
              <MapPin className="mt-1 size-4 shrink-0 text-[#9b4e3f]" />
              <p>Informasi lokasi, jadwal acara, dan tautan peta dapat dicantumkan langsung di halaman undangan.</p>
            </div>
          </div>
        </div>
      </section>

      <Suspense fallback={<section className="px-6 py-16 text-center text-sm text-[#756e63]">Memuat daftar paket...</section>}>
        <PricingSection />
      </Suspense>

      <section className="mx-auto max-w-7xl px-6 py-16 md:px-10 md:py-20">
        <div className="max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Layanan</p>
          <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Dari desain sampai hari acara.</h2>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {services.map(({ icon: Icon, title, description }) => (
            <article key={title} className="rounded-3xl border border-[#dfd5c4] bg-white p-6">
              <span className="grid size-11 place-items-center rounded-2xl bg-[#efe6d7]">
                <Icon className="size-5 text-[#9b4e3f]" />
              </span>
              <h3 className="mt-5 font-[family-name:var(--font-cormorant)] text-2xl font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#756e63]">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="border-t border-[#dfd5c4] bg-white/60 px-6 py-8 text-center text-sm text-[#756e63]">
        Nusantara Wedding · Undangan digital untuk cerita yang istimewa.
      </footer>
    </main>
  );
}
