import Link from "next/link";
import { connection } from "next/server";
import { and, asc, desc, eq, gt } from "drizzle-orm";
import { getPlanPrice, getPlanPromoStatus } from "@/lib/plan-pricing";
import { db } from "@/lib/db";
import { subscriptionPlans, subscriptions } from "@/lib/db/schema";
import { getAccountSession } from "@/lib/account-auth";
import { isDokuEnabled } from "@/lib/integration-settings";
import PricingPlanCards from "./tentang-kami/pricing-plan-cards";

const paymentGroups = [
  {
    title: "Virtual Account",
    methods: [
      { name: "BCA", mark: "BCA", color: "#0066ae" },
      { name: "Bank Mandiri", mark: "mandiri", color: "#003d79" },
      { name: "Bank Syariah Indonesia", mark: "BSI", color: "#00a39d" },
      { name: "BRI", mark: "BRI", color: "#00529c" },
      { name: "BNI", mark: "BNI", color: "#f15a23" },
      { name: "DOKU", mark: "DOKU", color: "#e31e24" },
      { name: "Permata", mark: "Permata", color: "#00a3ad" },
      { name: "CIMB Niaga", mark: "CIMB", color: "#ed1b2f" },
      { name: "Danamon", mark: "danamon", color: "#009b3a" },
      { name: "BTN", mark: "BTN", color: "#00a0e3" },
      { name: "BNC", mark: "BNC", color: "#d4a20b" },
      { name: "BSS", mark: "BSS", color: "#006f74" },
      { name: "BJB", mark: "bjb", color: "#0075ba" },
      { name: "Sinarmas", mark: "Sinarmas", color: "#f58220" },
    ],
  },
  {
    title: "QRIS & dompet digital",
    methods: [
      { name: "QRIS", mark: "QRIS", color: "#006cb7" },
      { name: "OVO", mark: "OVO", color: "#4c2a86" },
      { name: "ShopeePay", mark: "ShopeePay", color: "#ee4d2d" },
      { name: "DOKU Wallet", mark: "DOKU", color: "#e31e24" },
      { name: "LinkAja", mark: "LinkAja", color: "#e42313" },
      { name: "DANA", mark: "DANA", color: "#108ee9" },
    ],
  },
  {
    title: "Kanal pembayaran lainnya",
    methods: [
      { name: "Alfa Group", mark: "Alfa", color: "#ed1c24", channel: "Alfamart, Alfamidi, Dan+Dan" },
      { name: "Indomaret", mark: "Indomaret", color: "#ed1c24" },
      { name: "Kartu kredit", mark: "Kartu", color: "#385a70" },
      { name: "Google Pay", mark: "Google Pay", color: "#4285f4" },
      { name: "Akulaku", mark: "Akulaku", color: "#e62e2e" },
      { name: "Kredivo", mark: "Kredivo", color: "#242b57" },
      { name: "Indodana", mark: "Indodana", color: "#00a4a6" },
      { name: "Direct Debit BRI", mark: "BRI", color: "#00529c" },
      { name: "Jenius Pay", mark: "Jenius", color: "#e8397b" },
      { name: "Kartu Kredit Indonesia", mark: "KKI", color: "#385a70" },
    ],
  },
];

export default async function PublicPricingSection() {
  await connection();
  const now = new Date();
  const [plans, user, dokuEnabled] = await Promise.all([
    db.select().from(subscriptionPlans)
      .where(and(eq(subscriptionPlans.isActive, true), gt(subscriptionPlans.price, 0)))
      .orderBy(asc(subscriptionPlans.guestLimit), asc(subscriptionPlans.interval)),
    getAccountSession(),
    isDokuEnabled(),
  ]);
  const activeSubscription = user
    ? await db.query.subscriptions.findFirst({
        where: and(
          eq(subscriptions.userId, user.id),
          eq(subscriptions.isActive, true),
          gt(subscriptions.endsAt, now),
        ),
        with: { plan: { columns: { name: true, designType: true } } },
        orderBy: [desc(subscriptions.endsAt)],
      })
    : null;
  const planCards = plans.map((plan) => {
    const pricing = getPlanPrice(plan, now);
    const discountType: "PERCENT" | "FIXED" | null =
      plan.discountType === "PERCENT" || plan.discountType === "FIXED" ? plan.discountType : null;
    const promoStatus = getPlanPromoStatus(plan, now);
    return {
      id: plan.id,
      name: plan.name,
      description: plan.description,
      price: plan.price,
      currency: plan.currency,
      interval: plan.interval,
      guestLimit: plan.guestLimit,
      invitationLimit: plan.invitationLimit,
      designType: plan.designType,
      effectivePrice: pricing.price,
      discountActive: pricing.discountActive,
      originalPrice: pricing.originalPrice,
      discountAmount: pricing.discountAmount,
      discountStartsAt: plan.discountStartsAt?.toISOString() ?? null,
      discountEndsAt: plan.discountEndsAt?.toISOString() ?? null,
      discountType,
      discountValue: plan.discountValue,
      promoStatus,
    };
  });

  return (
    <>
      <section id="paket" className="scroll-mt-6 border-y border-[#dfd5c4] bg-white/60">
        <div className="mx-auto max-w-7xl px-6 py-16 md:px-10 md:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Paket berlangganan</p>
              <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Pilih kapasitas yang sesuai.</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#756e63]">Pilih kapasitas tamu dan masa aktif yang sesuai dengan kebutuhan acara.</p>
            </div>
            <Link href={user ? "/user" : "/login?redirectTo=%2Fuser%2Fpackages"} className="rounded-full border border-[#d7cbb7] bg-white px-5 py-3 text-sm font-semibold">
              {user ? "Dashboard pelanggan" : "Masuk untuk berlangganan"}
            </Link>
          </div>
          {activeSubscription && (
            <div className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#d9e4d3] bg-[#f1f6ee] p-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#52644b]">Paket sudah aktif</p>
                <p className="mt-1 font-[family-name:var(--font-cormorant)] text-2xl font-semibold text-[#334c2c]">{activeSubscription.plan.name}</p>
                <p className="mt-1 text-sm text-[#52644b]">Paket aktif tetap bisa digunakan, dan kamu bisa membeli paket tambahan kapan saja.</p>
                <p className="mt-1 text-sm font-semibold text-[#385a70]">
                  Tampilan undangan: {activeSubscription.plan.designType === "PREMIUM" ? "Premium" : "Original"}
                </p>
              </div>
              <Link href="/user/packages" className="rounded-full bg-[#9b4e3f] px-5 py-3 text-sm font-semibold text-white">
                Beli paket lain
              </Link>
            </div>
          )}
          {planCards.length === 0 ? (
            <p className="mt-6 rounded-2xl border border-[#dfd5c4] bg-white p-5 text-sm text-[#756e63]">Paket sedang disiapkan. Silakan kembali lagi nanti.</p>
          ) : (
            <PricingPlanCards plans={planCards} authenticated={Boolean(user)} />
          )}
        </div>
      </section>
      {dokuEnabled && (
        <section className="border-b border-[#dfd5c4] bg-[#f8f4ec]">
          <div className="mx-auto max-w-7xl px-6 py-16 text-center md:px-10 md:py-20">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Pembayaran aman melalui DOKU</p>
            <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Metode Pembayaran</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-[#756e63]">
              Kanal yang didukung DOKU Checkout. Metode yang muncul saat pembayaran mengikuti kanal yang diaktifkan pada akun DOKU.
            </p>
            <div className="mt-8 space-y-8 text-left">
              {paymentGroups.map(({ title, methods }) => (
                <div key={title}>
                  <h3 className="mb-3 text-sm font-semibold text-[#2d3d53]">{title}</h3>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                    {methods.map(({ name, mark, color, channel }) => (
                      <div key={name} className="flex min-h-28 flex-col items-center justify-center rounded-2xl border border-[#e5e9f1] bg-white px-3 py-4 text-center shadow-sm">
                        <span
                          aria-hidden="true"
                          className="flex h-9 items-center justify-center text-lg font-extrabold tracking-tight"
                          style={{ color }}
                        >
                          {mark}
                        </span>
                        <p className="mt-2 text-sm font-bold text-[#2d3d53]">{name}</p>
                        {channel && <p className="mt-1 text-[11px] text-[#756e63]">{channel}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
