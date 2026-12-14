"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import FeedbackDialog from "@/components/feedback-dialog";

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
  }).format(new Date(value));
}

export default function PricingPlanCards({
  plans,
  authenticated,
  midtransEnabled,
}: {
  plans: Plan[];
  authenticated: boolean;
  midtransEnabled: boolean;
}) {
  const router = useRouter();
  const [pendingPlanId, setPendingPlanId] = useState("");
  const [dialog, setDialog] = useState<{ title: string; message: string } | null>(null);

  async function choosePlan(planId: string) {
    setPendingPlanId(planId);
    setDialog(null);
    try {
      const response = await fetch(midtransEnabled ? "/api/account/checkout" : "/api/account/select-plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const result = await response.json() as { error?: string; redirectUrl?: string };
      if (!response.ok) {
        setDialog({
          title: "Paket belum dapat dipilih",
          message: result.error ?? "Terjadi kesalahan saat memilih paket.",
        });
        return;
      }

      if (midtransEnabled) {
        if (!result.redirectUrl) throw new Error("Tautan pembayaran tidak tersedia.");
        window.location.assign(result.redirectUrl);
        return;
      }

      router.push("/akun");
      router.refresh();
    } catch (selectionError) {
      setDialog({
        title: "Paket belum dapat dipilih",
        message: selectionError instanceof Error ? selectionError.message : "Terjadi kesalahan saat memilih paket.",
      });
    } finally {
      setPendingPlanId("");
    }
  }

  return (
    <>
      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {plans.map((plan) => (
          <article key={plan.id} className="rounded-3xl border border-[#dfd5c4] bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#9b4e3f]">{plan.interval === "YEAR" ? "Tahunan" : "Bulanan"}</p>
            <h3 className="mt-2 font-[family-name:var(--font-cormorant)] text-3xl font-semibold">{plan.guestLimit} tamu</h3>
            <p className="mt-1 inline-flex rounded-full bg-[#f5f2eb] px-3 py-1 text-[11px] font-semibold text-[#385a70]">
              Desain {plan.designType === "PREMIUM" ? "Premium" : "Original"}
            </p>
            <p className="mt-1 text-xs text-[#827866]">
              {plan.invitationLimit === null
                ? "Undangan unlimited"
                : `Maksimal ${plan.invitationLimit} undangan`}
            </p>
            <p className="mt-3 text-2xl font-semibold">{formatPrice(plan.effectivePrice, plan.currency)}</p>
            {plan.discountActive && (
              <p className="mt-1 text-xs text-[#827866]">
                <span className="line-through">{formatPrice(plan.originalPrice, plan.currency)}</span>
                <span className="ml-2 font-semibold text-[#9b4e3f]">Hemat {formatPrice(plan.discountAmount, plan.currency)}</span>
                {plan.originalPrice > 0 && (
                  <span className="ml-2 font-semibold text-[#9b4e3f]">
                    ({Math.round((plan.discountAmount / plan.originalPrice) * 100)}% off)
                  </span>
                )}
              </p>
            )}
            {(plan.discountStartsAt || plan.discountEndsAt) && (
              <p className="mt-2 text-xs text-[#827866]">
                Periode promo: {plan.discountStartsAt ? formatPromoDate(plan.discountStartsAt) : "tanpa batas awal"}
                {" – "}
                {plan.discountEndsAt ? formatPromoDate(plan.discountEndsAt) : "tanpa batas akhir"}
                {plan.promoStatus !== "active" && (
                  <span className="mt-1 block">
                    {plan.promoStatus === "upcoming" ? "Harga promo belum berlaku." : "Promo telah berakhir; harga normal berlaku."}
                  </span>
                )}
              </p>
            )}
            <p className="mt-1 text-xs text-[#827866]">per {plan.interval === "YEAR" ? "tahun" : "bulan"}</p>
            {plan.description && <p className="mt-3 text-sm text-[#756e63]">{plan.description}</p>}
            {authenticated ? (
              <Button
                type="button"
                disabled={pendingPlanId !== ""}
                onClick={() => void choosePlan(plan.id)}
                className="mt-5 w-full rounded-full bg-[#9b4e3f] px-4 py-3 text-center text-sm font-semibold text-white disabled:opacity-60"
              >
                {pendingPlanId === plan.id ? "Memproses..." : midtransEnabled ? "Pilih & bayar dengan Midtrans" : "Pilih paket"}
              </Button>
            ) : (
              <Link href="/login?redirectTo=%2F" className="mt-5 block rounded-full bg-[#9b4e3f] px-4 py-3 text-center text-sm font-semibold text-white">
                Masuk &amp; pilih paket
              </Link>
            )}
          </article>
        ))}
      </div>
      {dialog && (
        <FeedbackDialog
          title={dialog.title}
          message={dialog.message}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
