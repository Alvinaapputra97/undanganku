import Link from "next/link";
import { connection } from "next/server";
import { and, asc, desc, eq, gt } from "drizzle-orm";
import { getPlanPrice } from "@/lib/plan-pricing";
import { db } from "@/lib/db";
import { subscriptionPlans, subscriptions } from "@/lib/db/schema";
import { getAccountSession } from "@/lib/account-auth";
import { isMidtransEnabled } from "@/lib/integration-settings";
import PricingPlanCards from "./tentang-kami/pricing-plan-cards";

export default async function PublicPricingSection() {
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
        with: { plan: { columns: { name: true, designType: true } } },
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
      designType: plan.designType,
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
    <section id="paket" className="scroll-mt-6 border-y border-[#dfd5c4] bg-white/60">
      <div className="mx-auto max-w-7xl px-6 py-16 md:px-10 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Paket berlangganan</p>
            <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Pilih kapasitas yang sesuai.</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[#756e63]">Pilih kapasitas tamu dan masa aktif yang sesuai dengan kebutuhan acara.</p>
          </div>
          <Link href={user ? "/akun" : "/login?redirectTo=%2F"} className="rounded-full border border-[#d7cbb7] bg-white px-5 py-3 text-sm font-semibold">
            {user ? "Dashboard pelanggan" : "Masuk untuk berlangganan"}
          </Link>
        </div>
        {activeSubscription ? (
          <div className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#d9e4d3] bg-[#f1f6ee] p-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#52644b]">Paket sudah aktif</p>
              <p className="mt-1 font-[family-name:var(--font-cormorant)] text-2xl font-semibold text-[#334c2c]">{activeSubscription.plan.name}</p>
              <p className="mt-1 text-sm text-[#52644b]">Lanjutkan langsung ke pengisian undangan tanpa memilih paket lagi.</p>
              <p className="mt-1 text-sm font-semibold text-[#385a70]">
                Tampilan undangan: {activeSubscription.plan.designType === "PREMIUM" ? "Premium" : "Original"}
              </p>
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
