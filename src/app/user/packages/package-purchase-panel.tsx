"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { sessionFetch } from "@/lib/session-fetch";

type Plan = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  effectivePrice: number;
  originalPrice: number;
  discountAmount: number;
  discountActive: boolean;
  currency: string;
  interval: string;
  guestLimit: number;
  invitationLimit: number | null;
  designType: "ORIGINAL" | "PREMIUM";
};

type Theme = { id: string; name: string; categoryName: string };

function formatPrice(value: number, currency: string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export default function PackagePurchasePanel({
  plans,
  themes,
  dokuEnabled,
  activePackageCount,
  pendingCheckout,
  purchaseId,
  initialPlanId,
}: {
  plans: Plan[];
  themes: Theme[];
  dokuEnabled: boolean;
  activePackageCount: number;
  pendingCheckout: { id: string; planName: string; checkoutUrl: string | null; provider: string | null; canCancel: boolean } | null;
  purchaseId: string | null;
  initialPlanId: string | null;
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [themeId, setThemeId] = useState(themes[0]?.id ?? "");
  const [selectedPlanId, setSelectedPlanId] = useState(
    plans.some((plan) => plan.id === initialPlanId) ? initialPlanId ?? "" : plans[0]?.id ?? "",
  );
  const [pendingPlanId, setPendingPlanId] = useState("");
  const [error, setError] = useState("");
  const [cancellingCheckout, setCancellingCheckout] = useState(false);
  const [waitingForPayment, setWaitingForPayment] = useState(Boolean(purchaseId));
  const [paymentNotice, setPaymentNotice] = useState(
    purchaseId ? "Pembayaran sedang diverifikasi. Undangan akan terbuka otomatis setelah konfirmasi diterima." : "",
  );

  useEffect(() => {
    if (!purchaseId) return;
    let cancelled = false;
    let attempts = 0;
    let timer: number | undefined;

    async function checkPayment() {
      attempts += 1;
      try {
        const response = await sessionFetch("/api/account/checkout/status", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ subscriptionId: purchaseId }),
        });
        const result = await response.json() as {
          error?: unknown;
          status?: unknown;
          invitationId?: unknown;
        };
        if (!response.ok) {
          throw new Error(typeof result.error === "string" ? result.error : "Status pembayaran belum dapat diperiksa.");
        }
        if (cancelled) return;
        if (result.status === "paid") {
          setPaymentNotice("Pembayaran berhasil. Membuka editor undangan...");
          if (typeof result.invitationId === "string") {
            router.replace(`/user/invitations/${encodeURIComponent(result.invitationId)}/edit`);
          } else {
            router.replace("/user/invitations");
          }
          router.refresh();
          return;
        }
        if (result.status === "cancelled") {
          setWaitingForPayment(false);
          setPaymentNotice("Pembayaran berhasil dibatalkan.");
          router.refresh();
          return;
        }
        if (result.status === "expired" || result.status === "refunded") {
          setWaitingForPayment(false);
          setPaymentNotice(result.status === "expired"
            ? "Pembayaran kedaluwarsa. Silakan buat pesanan paket baru."
            : "Pembayaran telah dikembalikan.");
          router.refresh();
          return;
        }
        if (attempts >= 30) {
          setWaitingForPayment(false);
          setPaymentNotice("Pembayaran masih menunggu konfirmasi. Kamu bisa membuka Undangan untuk memeriksa status terbaru.");
          return;
        }
        timer = window.setTimeout(() => void checkPayment(), 10_000);
      } catch (statusError) {
        if (!cancelled) {
          setError(statusError instanceof Error ? statusError.message : "Status pembayaran belum dapat diperiksa.");
          if (attempts < 30) {
            timer = window.setTimeout(() => void checkPayment(), 10_000);
          } else {
            setWaitingForPayment(false);
          }
        }
      }
    }

    void checkPayment();
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [purchaseId, router]);

  async function buyPackage(planId: string) {
    if (!title.trim() || !themeId) {
      setError("Isi judul undangan dan pilih tema sebelum membeli paket.");
      return;
    }
    setPendingPlanId(planId);
    setError("");
    try {
      const response = await sessionFetch(dokuEnabled ? "/api/account/checkout" : "/api/account/select-plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planId, invitationTitle: title.trim(), themeId }),
      });
      const result = await response.json().catch(() => null) as {
        error?: unknown;
        redirectUrl?: unknown;
        subscriptionId?: unknown;
        subscription?: { invitationId?: unknown };
      } | null;
      if (!response.ok) {
        throw new Error(typeof result?.error === "string"
          ? result.error
          : `Paket gagal diproses (HTTP ${response.status}). Coba lagi atau hubungi admin.`);
      }
      if (!result) throw new Error("Respons pembelian paket tidak valid. Coba lagi.");
      if (dokuEnabled) {
        if (typeof result.redirectUrl !== "string" || typeof result.subscriptionId !== "string") {
          throw new Error("Respons checkout DOKU tidak valid.");
        }
        const checkoutUrl = new URL(result.redirectUrl);
        if (
          checkoutUrl.protocol !== "https:" ||
          (checkoutUrl.hostname !== "doku.com" && !checkoutUrl.hostname.endsWith(".doku.com"))
        ) {
          throw new Error("Tautan pembayaran DOKU tidak valid.");
        }
        window.location.assign(checkoutUrl.toString());
        return;
      }
      const invitationId = result.subscription?.invitationId;
      if (typeof invitationId !== "string") {
        throw new Error("Paket aktif, tetapi undangan tidak ditemukan.");
      }
      router.push(`/user/invitations/${encodeURIComponent(invitationId)}/edit`);
      router.refresh();
    } catch (purchaseError) {
      setError(purchaseError instanceof Error ? purchaseError.message : "Paket gagal diproses.");
    } finally {
      setPendingPlanId("");
    }
  }

  async function cancelPendingCheckout() {
    if (!pendingCheckout) return;
    if (!window.confirm("Batalkan pesanan pembayaran ini? Tautan pembayaran DOKU tidak akan bisa digunakan lagi.")) return;
    setCancellingCheckout(true);
    setError("");
    try {
      const response = await sessionFetch("/api/account/checkout/cancel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ paymentId: pendingCheckout.id }),
      });
      const result = await response.json() as { error?: unknown };
      if (!response.ok) {
        throw new Error(typeof result.error === "string" ? result.error : "Pembayaran gagal dibatalkan.");
      }
      setPaymentNotice("Pembayaran berhasil dibatalkan. Kamu bisa memilih paket kembali.");
      router.refresh();
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : "Pembayaran gagal dibatalkan.");
    } finally {
      setCancellingCheckout(false);
    }
  }

  return (
    <div>
      <section className="rounded-3xl border border-[#e5dccd] bg-white p-5 sm:p-7">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f3e8e1] text-[#9b4e3f]">
            <Sparkles aria-hidden="true" className="size-5" />
          </span>
          <div>
            <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">Siapkan undangan baru</h2>
            <p className="mt-1 text-sm leading-6 text-[#756e63]">Setiap pembelian paket akan membuat satu undangan tersendiri.</p>
          </div>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Judul undangan
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              minLength={2}
              maxLength={120}
              placeholder="Contoh: Raka & Ayu"
              className="mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#9b4e3f]"
            />
          </label>
          <label className="block text-sm font-medium">
            Pilih tema
            <NativeSelect
              value={themeId}
              onChange={(event) => setThemeId(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#9b4e3f]"
            >
              {themes.length === 0 && <option value="">Belum ada tema tersedia</option>}
              {themes.map((theme) => (
                <option key={theme.id} value={theme.id}>{theme.categoryName} · {theme.name}</option>
              ))}
            </NativeSelect>
          </label>
        </div>
      </section>

      {activePackageCount > 0 && (
        <p className="mt-5 rounded-2xl border border-[#d9e4d3] bg-[#f1f6ee] px-5 py-4 text-sm text-[#43583e]">
          Kamu memiliki {activePackageCount} paket aktif. Paket tambahan tetap bisa dibeli dan akan membuat undangan baru.
        </p>
      )}
      {pendingCheckout && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ead9b5] bg-[#fff9eb] px-5 py-4">
          <div>
            <p className="text-sm font-semibold">Pembayaran tertunda: {pendingCheckout.planName}</p>
            <p className="mt-1 text-xs text-[#756e63]">
              {pendingCheckout.checkoutUrl
                ? "Selesaikan pembayaran ini sebelum membuat checkout baru."
                : "Tautan pembayaran belum tersedia. Hubungi admin untuk memeriksa pesanan ini."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {pendingCheckout.checkoutUrl && (
              <a href={pendingCheckout.checkoutUrl} className="rounded-full bg-[#9b4e3f] px-4 py-2.5 text-sm font-semibold text-white">
                Lanjutkan pembayaran
              </a>
            )}
            {pendingCheckout.provider === "DOKU" && pendingCheckout.canCancel && (
              <Button
                type="button"
                disabled={cancellingCheckout}
                onClick={() => void cancelPendingCheckout()}
                className="rounded-full border border-[#d7cbb7] bg-white px-4 py-2.5 text-sm font-semibold text-[#514940] hover:bg-[#fbf8f2] disabled:opacity-60"
              >
                {cancellingCheckout ? "Membatalkan..." : "Batalkan pembayaran"}
              </Button>
            )}
            {pendingCheckout.provider === "DOKU" && !pendingCheckout.canCancel && (
              <span className="self-center text-xs text-[#756e63]">Hubungi admin untuk membatalkan pesanan ini.</span>
            )}
          </div>
        </div>
      )}
      {!themes.length && (
        <p role="alert" className="mt-5 rounded-2xl border border-[#ead9b5] bg-[#fff9eb] px-5 py-4 text-sm text-[#755c35]">
          Belum ada tema aktif. Pembelian paket akan tersedia setelah admin mengaktifkan tema.
        </p>
      )}
      {paymentNotice && (
        <p role="status" className="mt-5 flex items-center gap-2 rounded-2xl border border-[#ead9b5] bg-[#fff9eb] px-5 py-4 text-sm text-[#755c35]">
          {waitingForPayment && <LoaderCircle aria-hidden="true" className="size-4 shrink-0 animate-spin" />}
          {paymentNotice}
        </p>
      )}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}

      {plans.length ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => (
            <article key={plan.id} className={`flex flex-col rounded-3xl border bg-white p-5 transition sm:p-6 ${selectedPlanId === plan.id ? "border-[#9b4e3f] ring-2 ring-[#9b4e3f]/15" : "border-[#e5dccd]"}`}>
              <button
                type="button"
                aria-pressed={selectedPlanId === plan.id}
                onClick={() => setSelectedPlanId(plan.id)}
                className="w-full text-left"
              >
                <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#9b4e3f]">{plan.name}</span>
                <span className="mt-2 block font-[family-name:var(--font-cormorant)] text-3xl font-semibold">
                  {formatPrice(plan.effectivePrice, plan.currency)}
                </span>
                {plan.discountActive && (
                  <span className="mt-1 block text-xs text-[#827866]">
                    <span className="line-through">{formatPrice(plan.originalPrice, plan.currency)}</span>
                    <span className="ml-2 font-semibold text-[#9b4e3f]">Hemat {formatPrice(plan.discountAmount, plan.currency)}</span>
                  </span>
                )}
                <span className="mt-1 block text-xs text-[#827866]">per {plan.interval === "YEAR" ? "tahun" : "bulan"}</span>
              </button>
              {plan.description && <p className="mt-4 text-sm leading-6 text-[#756e63]">{plan.description}</p>}
              <ul className="mt-4 space-y-2 text-sm text-[#514940]">
                <li className="flex gap-2"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#738467]" />Maksimal {plan.guestLimit} tamu</li>
                <li className="flex gap-2"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#738467]" />Desain {plan.designType === "PREMIUM" ? "Premium" : "Original"}</li>
                <li className="flex gap-2"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#738467]" />
                  {plan.invitationLimit === null ? "Undangan tanpa batas" : `Maksimal ${plan.invitationLimit} undangan per paket`}
                </li>
              </ul>
              <button
                type="button"
                aria-pressed={selectedPlanId === plan.id}
                onClick={() => setSelectedPlanId(plan.id)}
                className={`mt-6 w-full rounded-full px-5 py-3 text-sm font-semibold transition ${selectedPlanId === plan.id ? "bg-[#f3e8e1] text-[#8b473a]" : "border border-[#d7cbb7] text-[#514940] hover:bg-[#fbf8f2]"}`}
              >
                {selectedPlanId === plan.id ? "Paket dipilih" : "Pilih paket ini"}
              </button>
            </article>
          ))}
          <div className="md:col-span-2 xl:col-span-3">
            <Button
              type="button"
              disabled={Boolean(pendingPlanId) || !themes.length || Boolean(pendingCheckout) || waitingForPayment || !selectedPlanId}
              onClick={() => void buyPackage(selectedPlanId)}
              className="w-full rounded-full bg-[#9b4e3f] px-5 py-3 text-sm font-semibold text-white hover:bg-[#824033] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:min-w-64"
            >
              {pendingPlanId ? "Memproses..." : dokuEnabled ? "Beli & bayar paket terpilih" : "Beli paket terpilih"}
            </Button>
          </div>
        </div>
      ) : (
        <p className="mt-6 rounded-2xl border border-[#e5dccd] bg-white p-5 text-sm text-[#756e63]">
          Belum ada paket aktif untuk dibeli. Silakan hubungi admin.
        </p>
      )}
    </div>
  );
}
