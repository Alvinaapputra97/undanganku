"use client";

import { sessionFetch } from "@/lib/session-fetch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import FeedbackDialog from "@/components/feedback-dialog";
import AccountNavigation from "@/components/account-navigation";
import { formatDate } from "@/lib/date-format";
import { groupThemesByCategory } from "@/lib/theme-groups";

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
  effectivePrice?: number;
  originalPrice?: number;
  discountAmount?: number;
  discountActive?: boolean;
};

type ActiveSubscription = {
  endsAt: string;
  plan: Plan;
} | null;

type PendingPayment = {
  id: string;
  provider: string | null;
  canCancel: boolean;
  checkoutUrl: string | null;
  plan: Plan;
};

type ThemeOption = {
  id: string;
  name: string;
  category: { name: string };
};

type InvitationSummary = {
  id: string;
  title: string;
  slug: string;
  status: string;
};

function formatPrice(amount: number, currency: string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

type DokuStatusResult = {
  status: "paid" | "expired" | "cancelled" | "refunded" | "pending" | "none";
  retryAfterSeconds?: number;
};

async function requestDokuPaymentStatus(): Promise<DokuStatusResult> {
  const response = await sessionFetch("/api/account/checkout/status", { method: "POST" });
  const result = await response.json() as { error?: unknown; status?: unknown; retryAfterSeconds?: unknown };
  if (!response.ok) {
    throw new Error(typeof result.error === "string" ? result.error : "Status pembayaran belum dapat diperiksa.");
  }
  if (
    result.status !== "paid" &&
    result.status !== "expired" &&
    result.status !== "cancelled" &&
    result.status !== "refunded" &&
    result.status !== "pending" &&
    result.status !== "none"
  ) {
    throw new Error("Respons pemeriksaan status pembayaran tidak dikenali.");
  }
  return {
    status: result.status,
    ...(typeof result.retryAfterSeconds === "number" && Number.isFinite(result.retryAfterSeconds)
      ? { retryAfterSeconds: result.retryAfterSeconds }
      : {}),
  };
}

export default function PackageDashboard({
  email,
  activeSubscription,
  pendingPayments,
  plans,
  dokuEnabled,
  paymentReturn,
  themes,
  invitations: initialInvitations,
}: {
  email: string;
  activeSubscription: ActiveSubscription;
  pendingPayments: PendingPayment[];
  plans: Plan[];
  dokuEnabled: boolean;
  paymentReturn: boolean;
  themes: ThemeOption[];
  invitations: InvitationSummary[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState("");
  const [paymentConfirmationTimedOut, setPaymentConfirmationTimedOut] = useState(false);
  const [paymentResolution, setPaymentResolution] = useState<"expired" | "cancelled" | "refunded" | null>(null);
  const [checkingDokuStatus, setCheckingDokuStatus] = useState(false);
  const [cancellingPaymentId, setCancellingPaymentId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [title, setTitle] = useState("");
  const [themeId, setThemeId] = useState(themes[0]?.id ?? "");
  const themesByCategory = groupThemesByCategory(themes);
  const invitations = initialInvitations;
  const paymentReturnStatus = !paymentReturn
    ? null
    : activeSubscription
      ? "confirmed"
      : paymentResolution ? "closed"
        : paymentConfirmationTimedOut ? "unconfirmed" : "checking";

  useEffect(() => {
    if (paymentReturnStatus !== "checking") return;

    const refreshInterval = window.setInterval(() => router.refresh(), 15_000);
    const waitTimeout = window.setTimeout(() => {
      setPaymentConfirmationTimedOut(true);
    }, 5 * 60_000);
    return () => {
      window.clearInterval(refreshInterval);
      window.clearTimeout(waitTimeout);
    };
  }, [paymentReturnStatus, router]);

  useEffect(() => {
    if (paymentReturnStatus !== "checking") return;

    let cancelled = false;
    let retryTimer: number | undefined;
    let attempts = 0;
    async function checkStatus() {
      attempts += 1;
      setCheckingDokuStatus(true);
      try {
        const result = await requestDokuPaymentStatus();
        if (cancelled) return;

        if (result.status === "paid") {
          setPaymentResolution(null);
          setPaymentConfirmationTimedOut(false);
          router.refresh();
        } else if (result.status === "expired" || result.status === "cancelled" || result.status === "refunded") {
          setPaymentResolution(result.status);
          setPaymentConfirmationTimedOut(true);
          router.refresh();
        } else {
          if (attempts < 10) {
            const delaySeconds = result.status === "pending" && result.retryAfterSeconds
              ? result.retryAfterSeconds
              : 30;
            retryTimer = window.setTimeout(() => void checkStatus(), delaySeconds * 1_000);
          } else {
            setPaymentConfirmationTimedOut(true);
            router.refresh();
          }
        }
      } catch (statusError) {
        if (!cancelled) {
          if (attempts < 10) {
            retryTimer = window.setTimeout(() => void checkStatus(), 30_000);
          } else {
            setError(statusError instanceof Error ? statusError.message : "Status pembayaran belum dapat diperiksa.");
            setPaymentConfirmationTimedOut(true);
          }
        }
      } finally {
        if (!cancelled) setCheckingDokuStatus(false);
      }
    }

    void checkStatus();
    return () => {
      cancelled = true;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
    };
  }, [paymentReturnStatus, router]);

  useEffect(() => {
    if (paymentReturnStatus !== "confirmed") return;
    document.getElementById("buat-undangan-baru")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, [paymentReturnStatus]);

  async function logout() {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (!response.ok) {
      setError("Logout gagal. Silakan coba kembali.");
      return;
    }
    router.push("/");
    router.refresh();
  }

  async function checkPendingDokuPayment() {
    setCheckingDokuStatus(true);
    setError("");
    try {
      const result = await requestDokuPaymentStatus();

      if (result.status === "paid") {
        setPaymentResolution(null);
        setPaymentConfirmationTimedOut(false);
        router.refresh();
      } else if (result.status === "expired" || result.status === "cancelled" || result.status === "refunded") {
        setPaymentResolution(result.status);
        setPaymentConfirmationTimedOut(true);
        router.refresh();
      } else if (result.status === "pending" || result.status === "none") {
        setPaymentConfirmationTimedOut(true);
        router.refresh();
      } else {
        throw new Error("Respons pemeriksaan status pembayaran tidak dikenali.");
      }
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : "Status pembayaran belum dapat diperiksa.");
    } finally {
      setCheckingDokuStatus(false);
    }
  }

  async function selectPlan(planId: string) {
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await sessionFetch(dokuEnabled ? "/api/account/checkout" : "/api/account/select-plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const result = await response.json() as { error?: unknown; redirectUrl?: unknown };
      if (!response.ok) {
        throw new Error(typeof result.error === "string" ? result.error : "Paket gagal dipilih.");
      }

      if (dokuEnabled) {
        if (typeof result.redirectUrl !== "string") {
          throw new Error("Tautan pembayaran DOKU tidak valid.");
        }
        const paymentUrl = new URL(result.redirectUrl);
        if (
          paymentUrl.protocol !== "https:"
          || (paymentUrl.hostname !== "doku.com" && !paymentUrl.hostname.endsWith(".doku.com"))
        ) {
          throw new Error("Tautan pembayaran DOKU tidak valid.");
        }
        setCheckoutUrl(paymentUrl.toString());
        window.location.assign(paymentUrl.toString());
      } else {
        setNotice("Paket berhasil dipilih dan kini aktif.");
        router.refresh();
      }
    } catch (selectionError) {
      setError(selectionError instanceof Error ? selectionError.message : "Paket gagal dipilih.");
    } finally {
      setPending(false);
    }
  }

  async function cancelPayment(paymentId: string) {
    if (!window.confirm("Batalkan pesanan pembayaran ini? Tautan pembayaran DOKU tidak akan bisa digunakan lagi.")) return;
    setError("");
    setNotice("");
    setCancellingPaymentId(paymentId);
    try {
      const response = await sessionFetch("/api/account/checkout/cancel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ paymentId }),
      });
      const result = await response.json() as { error?: unknown };
      if (!response.ok) {
        throw new Error(typeof result.error === "string" ? result.error : "Pembayaran gagal dibatalkan.");
      }
      setNotice("Pembayaran berhasil dibatalkan.");
      router.refresh();
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : "Pembayaran gagal dibatalkan.");
    } finally {
      setCancellingPaymentId("");
    }
  }

  async function createInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await sessionFetch("/api/account/invitations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, themeId }),
      });
      const result = (await response.json()) as {
        error?: unknown;
        invitation?: { id?: unknown };
      };
      const invitationId = result.invitation?.id;
      if (!response.ok || typeof invitationId !== "string") {
        throw new Error(typeof result.error === "string" ? result.error : "Undangan gagal dibuat.");
      }
      router.push(`/akun/undangan/${encodeURIComponent(invitationId)}`);
      router.refresh();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Undangan gagal dibuat.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f8f4ec]">
      <nav className="sticky top-0 z-50 border-b border-[#dfd5c4] bg-white/95 px-4 py-3 backdrop-blur sm:px-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <Link href="/" className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">Satu Moment</Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden max-w-48 truncate text-[#756e63] sm:block">{email}</span>
            <Button type="button" onClick={logout} className="rounded-full border border-[#d7cbb7] px-4 py-2">Keluar</Button>
          </div>
          <div className="w-full">
            <AccountNavigation current="dashboard" />
          </div>
        </div>
      </nav>
      <div className="mx-auto max-w-6xl px-5 py-8">
        <header className="mb-7">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Dashboard pelanggan</p>
          <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">
            {activeSubscription ? "Buat undangan" : "Pilih paket undangan"}
          </h1>
          <p className="mt-2 text-sm text-[#756e63]">
            {activeSubscription
              ? "Paketmu sudah aktif. Buat undangan baru atau sesuaikan undangan yang sudah ada."
              : dokuEnabled
                ? "Pilih paket dan selesaikan pembayaran DOKU untuk mengaktifkan langganan."
                : "Pilih paket untuk langsung mengaktifkan langganan."}
          </p>
        </header>

        {notice && <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
        {paymentReturnStatus === "checking" && (
          <p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            Anda kembali dari DOKU. Kami sedang memeriksa status pembayaran dan menunggu notifikasi. Paket akan aktif otomatis setelah terverifikasi.
          </p>
        )}
        {paymentReturnStatus === "confirmed" && (
          <p role="status" className="mb-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">
            Pembayaran berhasil diverifikasi. Paket Anda sudah aktif dan bisa digunakan.
          </p>
        )}
        {paymentReturnStatus === "unconfirmed" && (
          <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <p>Konfirmasi pembayaran belum diterima. Periksa status langsung ke DOKU sebelum membuat pembayaran baru.</p>
            <Button
              type="button"
              disabled={checkingDokuStatus}
              onClick={() => void checkPendingDokuPayment()}
              className="rounded-full bg-[#9b4e3f] px-4 py-2 text-sm font-semibold text-white"
            >
              {checkingDokuStatus ? "Memeriksa status..." : "Cek status DOKU"}
            </Button>
          </div>
        )}
        {paymentReturnStatus === "closed" && (
          <p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            {paymentResolution === "expired"
              ? "Pembayaran sebelumnya sudah kedaluwarsa. Anda dapat memilih paket lagi untuk membuat pembayaran baru."
              : paymentResolution === "cancelled"
                ? "Pembayaran sebelumnya berhasil dibatalkan. Anda dapat memilih paket lagi kapan saja."
                : "Pembayaran sebelumnya telah dikembalikan. Anda dapat memilih paket lagi jika ingin melanjutkan."}
          </p>
        )}
        {checkoutUrl && !paymentReturn && (
          <a href={checkoutUrl} className="mb-4 inline-block rounded-full bg-[#9b4e3f] px-5 py-3 text-sm font-semibold text-white">
            Lanjutkan ke pembayaran DOKU
          </a>
        )}

        {activeSubscription ? (
          <div className="space-y-6">
            <section className="rounded-3xl border border-[#d9e4d3] bg-[#f1f6ee] p-6">
              <p className="text-xs uppercase tracking-[0.16em] text-[#52644b]">Paket aktif</p>
              <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-3xl font-semibold text-[#334c2c]">
                {activeSubscription.plan.name}
              </h2>
              <p className="mt-2 text-sm text-[#52644b]">
                Maksimal {activeSubscription.plan.guestLimit} tamu · berlaku sampai{" "}
                {formatDate(activeSubscription.endsAt)}
              </p>
              <p className="mt-1 text-sm text-[#52644b]">
                {activeSubscription.plan.invitationLimit === null
                  ? "Pembuatan undangan unlimited."
                  : `Maksimal ${activeSubscription.plan.invitationLimit} undangan.`}
              </p>
              <p className="mt-1 text-sm font-semibold text-[#385a70]">
                Tampilan undangan: {activeSubscription.plan.designType === "PREMIUM" ? "Premium" : "Original"}
              </p>
              <p className="mt-2 text-xs text-[#52644b]">Paket sudah aktif dan tidak dapat diubah dari dashboard.</p>
            </section>

            <section id="buat-undangan-baru" className="scroll-mt-24 rounded-3xl border border-[#dfd5c4] bg-white p-6">
              <h2 className="font-[family-name:var(--font-cormorant)] text-3xl font-semibold">Buat undangan baru</h2>
              <p className="mt-1 text-sm text-[#756e63]">Buat undangan, lalu lengkapi detail acara dan pasangan di halaman pengaturan.</p>
              {themes.length === 0 ? (
                <p className="mt-4 rounded-xl bg-[#fbf8f2] p-4 text-sm text-[#756e63]">Belum ada tema yang tersedia. Silakan hubungi administrator.</p>
              ) : (
                <form onSubmit={(event) => void createInvitation(event)} className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                  <label className="block text-sm">
                    Nama undangan
                    <Input
                      required
                      minLength={2}
                      maxLength={120}
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#9b4e3f]"
                      placeholder="Contoh: Pernikahan Ayu & Raka"
                    />
                  </label>
                  <label className="block text-sm">
                    Pilih tema
                    <NativeSelect
                      required
                      value={themeId}
                      onChange={(event) => setThemeId(event.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#9b4e3f]"
                    >
                      {Object.entries(themesByCategory).map(([category, options]) => (
                        <optgroup key={category} label={category}>
                          {options.map((theme) => <option key={theme.id} value={theme.id}>{theme.name}</option>)}
                        </optgroup>
                      ))}
                    </NativeSelect>
                  </label>
                  <Button
                    disabled={pending || !themeId}
                    className="rounded-full bg-[#9b4e3f] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {pending ? "Membuat..." : "Buat undangan"}
                  </Button>
                </form>
              )}
            </section>

            {invitations.length > 0 && (
              <section className="rounded-3xl border border-[#dfd5c4] bg-white p-6">
                <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">Undangan saya</h2>
                <div className="mt-3 divide-y divide-[#eee8de]">
                  {invitations.map((invitation) => (
                    <div key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div>
                        <p className="font-medium">{invitation.title}</p>
                        <p className="text-xs text-[#827866]">{invitation.status === "PUBLISHED" ? "Terbit" : "Draf"}</p>
                      </div>
                      <Link href={`/akun/undangan/${encodeURIComponent(invitation.id)}`} className="rounded-full border border-[#d7cbb7] px-4 py-2 text-sm font-semibold text-[#514940]">
                        Sesuaikan undangan
                      </Link>
                      <Link href={`/akun/undangan/${encodeURIComponent(invitation.id)}/tamu`} className="rounded-full border border-[#d7cbb7] px-4 py-2 text-sm font-semibold text-[#514940]">
                        Kelola tamu
                      </Link>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : (
          <>
            {plans.length === 0 ? (
              <p className="rounded-2xl border border-[#dfd5c4] bg-white p-5 text-sm text-[#756e63]">
                Paket belum tersedia. Admin perlu mengatur harga dan mengaktifkan paket terlebih dahulu.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {plans.map((plan) => (
                  <article key={plan.id} className="rounded-3xl border border-[#dfd5c4] bg-white p-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#9b4e3f]">
                      {plan.interval === "YEAR" ? "Tahunan" : "Bulanan"}
                    </p>
                    <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-3xl font-semibold">
                      {plan.guestLimit} tamu
                    </h2>
                    <p className="mt-1 text-xs text-[#827866]">
                      {plan.invitationLimit === null
                        ? "Undangan unlimited"
                        : `Maksimal ${plan.invitationLimit} undangan`}
                    </p>
                    <p className="mt-2 text-xs font-semibold text-[#385a70]">
                      Desain {plan.designType === "PREMIUM" ? "Premium" : "Original"}
                    </p>
                    <p className="mt-2 text-2xl font-semibold">{formatPrice(plan.effectivePrice ?? plan.price, plan.currency)}</p>
                    {plan.discountActive && (
                      <p className="mt-1 text-xs text-[#827866]">
                        <span className="line-through">{formatPrice(plan.originalPrice ?? plan.price, plan.currency)}</span>
                        <span className="ml-2 font-semibold text-[#9b4e3f]">
                          Hemat {formatPrice(plan.discountAmount ?? 0, plan.currency)}
                        </span>
                      </p>
                    )}
                    <p className="mt-1 text-xs text-[#827866]">per {plan.interval === "YEAR" ? "tahun" : "bulan"}</p>
                    {plan.description && <p className="mt-3 text-sm text-[#756e63]">{plan.description}</p>}
                    <Button
                      disabled={pending || pendingPayments.length > 0}
                      onClick={() => void selectPlan(plan.id)}
                      className="mt-5 w-full rounded-full bg-[#9b4e3f] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {pending ? "Memproses..." : dokuEnabled ? "Pilih & bayar dengan DOKU" : "Pilih paket"}
                    </Button>
                  </article>
                ))}
              </div>
            )}

            {pendingPayments.length > 0 && paymentReturnStatus !== "confirmed" && (
              <section className="mt-6 rounded-3xl border border-[#ead9b5] bg-[#fff9eb] p-5">
                <h2 className="font-semibold">{paymentReturn ? "Verifikasi pembayaran" : "Pembayaran tertunda"}</h2>
                <p className="mt-1 text-sm text-[#756e63]">
                  {paymentReturn
                    ? "Pembayaran sudah dikirim ke DOKU. Tunggu verifikasi; Anda tidak perlu membayar ulang."
                    : "Selesaikan pembayaran yang tertunda sebelum memilih paket lain."}
                </p>
                {pendingPayments.map((payment) => (
                  <div key={payment.id} className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                    <span>{payment.plan.name}</span>
                    {paymentReturn ? (
                      <span className="font-medium text-[#756e63]">Menunggu verifikasi DOKU</span>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {payment.checkoutUrl && (
                          <a href={payment.checkoutUrl} className="rounded-full bg-[#9b4e3f] px-4 py-2 font-semibold text-white">
                            Lanjutkan pembayaran
                          </a>
                        )}
                        {payment.provider === "DOKU" && payment.canCancel && (
                          <Button
                            type="button"
                            disabled={Boolean(cancellingPaymentId)}
                            onClick={() => void cancelPayment(payment.id)}
                            className="rounded-full border border-[#d7cbb7] bg-white px-4 py-2 font-semibold text-[#514940] hover:bg-[#fbf8f2] disabled:opacity-60"
                          >
                            {cancellingPaymentId === payment.id ? "Membatalkan..." : "Batalkan"}
                          </Button>
                        )}
                        {payment.provider === "DOKU" && !payment.canCancel && (
                          <span className="self-center text-xs text-[#756e63]">Hubungi admin untuk membatalkan pesanan ini.</span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </section>
            )}
          </>
        )}
      </div>
      {error && <FeedbackDialog title="Terjadi kesalahan" message={error} onClose={() => setError("")} />}
    </main>
  );
}
