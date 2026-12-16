"use client";

import { Check, Crown, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Plan = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  interval: string;
  guestLimit: number;
  invitationLimit: number | null;
  designType: "ORIGINAL" | "PREMIUM";
  effectivePrice: number;
  originalPrice: number;
  discountAmount: number;
  discountActive: boolean;
  discountStartsAt: string | null;
  discountEndsAt: string | null;
  discountType: "PERCENT" | "FIXED" | null;
  discountValue: number | null;
  promoStatus: "none" | "upcoming" | "active" | "ended";
};

function formatPrice(amount: number, currency: string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatPromoDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

export default function PricingPlanCards({
  plans,
  authenticated,
}: {
  plans: Plan[];
  authenticated: boolean;
}) {
  const router = useRouter();

  function choosePlan(planId: string) {
    router.push(`/user/packages?plan=${encodeURIComponent(planId)}`);
  }

  return (
    <>
      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {plans.map((plan) => {
          const isPremium = plan.designType === "PREMIUM";
          const photoLimit = isPremium ? 15 : 5;
          const features = [
            `Desain ${isPremium ? "Premium" : "Original"}`,
            `Foto Wedding hingga ${photoLimit} gambar`,
            `Maksimal ${plan.guestLimit} tamu`,
            `Masa aktif ${plan.interval === "YEAR" ? "tahunan" : "bulanan"}`,
            plan.invitationLimit === null
              ? "Undangan unlimited"
              : `Maksimal ${plan.invitationLimit} undangan`,
          ];
          const TierIcon = isPremium ? Crown : Sparkles;

          return (
            <article
              key={plan.id}
              className={`relative flex h-full flex-col rounded-3xl border bg-white p-6 shadow-[0_12px_35px_rgba(47,42,18,.06)] ${
                isPremium ? "border-[#dfbd63]" : "border-[#dce4ef]"
              }`}
            >
              <div className="flex justify-center">
                <span className={`grid size-14 place-items-center rounded-2xl ${
                  isPremium ? "bg-[#fff4cc] text-[#a47b18]" : "bg-[#eef4fc] text-[#385a70]"
                }`}>
                  <TierIcon aria-hidden="true" className="size-8" />
                </span>
              </div>
              {isPremium && (
                <span className="absolute right-4 top-4 rounded-full bg-[#fff4cc] px-3 py-1 text-[9px] font-bold uppercase tracking-wide text-[#8b6817]">
                  Fitur lebih lengkap
                </span>
              )}
              <p className="mt-4 text-center text-xs font-bold uppercase tracking-[0.15em] text-[#385a70]">
                Versi {isPremium ? "Premium" : "Original"}
              </p>
              <h3 className="mt-2 text-center font-[family-name:var(--font-cormorant)] text-2xl font-semibold">
                {plan.name}
              </h3>
              <p className="mt-3 text-center text-3xl font-bold text-[#233449]">
                {formatPrice(plan.effectivePrice, plan.currency)}
              </p>
              {plan.discountActive && (
                <p className="mt-1 text-center text-xs text-[#827866]">
                  <span className="line-through">{formatPrice(plan.originalPrice, plan.currency)}</span>
                  <span className="ml-2 font-semibold text-[#9b4e3f]">Hemat {formatPrice(plan.discountAmount, plan.currency)}</span>
                  {plan.originalPrice > 0 && (
                    <span className="ml-2 font-semibold text-[#9b4e3f]">
                      ({Math.round((plan.discountAmount / plan.originalPrice) * 100)}% off)
                    </span>
                  )}
                </p>
              )}
              <p className="mt-1 text-center text-xs text-[#827866]">
                per {plan.interval === "YEAR" ? "tahun" : "bulan"}
              </p>
              {plan.promoStatus !== "none" && plan.promoStatus !== "ended" && plan.discountType && plan.discountValue !== null && (
                <p className="mt-2 text-center text-xs text-[#827866]">
                  {plan.discountType === "PERCENT"
                    ? `${plan.discountValue}%`
                    : `potongan ${formatPrice(plan.discountValue, plan.currency)}`}
                  {" · "}
                  {plan.discountStartsAt ? formatPromoDate(plan.discountStartsAt) : "tanpa batas awal"}
                  {" – "}
                  {plan.discountEndsAt ? formatPromoDate(plan.discountEndsAt) : "tanpa batas akhir"}
                  {plan.promoStatus === "upcoming" && <span className="mt-1 block">Harga promo belum berlaku.</span>}
                </p>
              )}
              {plan.description && <p className="mt-3 text-center text-sm text-[#756e63]">{plan.description}</p>}
              <ul className="mt-5 flex-1 space-y-3 border-t border-[#eee8de] pt-5">
                {features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm text-[#625b52]">
                    <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              {authenticated ? (
                <button
                  type="button"
                  onClick={() => choosePlan(plan.id)}
                  className="mt-6 w-full rounded-full bg-[#ffd166] px-4 py-3 text-center text-sm font-bold text-[#433719] transition hover:bg-[#f5c34c]"
                >
                  Pilih paket
                </button>
              ) : (
                <Link
                  href={`/login?redirectTo=${encodeURIComponent(`/user/packages?plan=${plan.id}`)}`}
                  className="mt-6 block w-full rounded-full bg-[#ffd166] px-4 py-3 text-center text-sm font-bold text-[#433719] transition hover:bg-[#f5c34c]"
                >
                  Masuk &amp; pilih paket
                </Link>
              )}
            </article>
          );
        })}
      </div>
    </>
  );
}
