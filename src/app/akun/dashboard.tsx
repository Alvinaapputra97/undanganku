"use client";

import { sessionFetch } from "@/lib/session-fetch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { groupThemesByCategory } from "@/lib/theme-groups";
import { formatDate } from "@/lib/date-format";
import { buildWeddingInvitationMessage, buildWhatsAppShareUrl } from "@/lib/whatsapp-share";
import SweetAlertNotice from "@/components/sweet-alert-notice";

type Plan = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  interval: string;
  guestLimit: number;
  effectivePrice?: number;
  originalPrice?: number;
  discountAmount?: number;
  discountActive?: boolean;
};
type Theme = { id: string; name: string; slug: string; previewUrl: string | null; category: { name: string } };
type Invitation = { id: string; title: string; slug: string; status: string };
type ActiveSubscription = {
  endsAt: string;
  plan: Plan;
} | null;
type PendingPayment = {
  id: string;
  checkoutUrl: string | null;
  plan: Plan;
}[];

const fieldClass = "mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#9b4e3f]";

export default function AccountDashboard({
  email,
  activeSubscription,
  pendingPayments,
  plans,
  themes,
  initialInvitations,
}: {
  email: string;
  activeSubscription: ActiveSubscription;
  pendingPayments: PendingPayment;
  plans: Plan[];
  themes: Theme[];
  initialInvitations: Invitation[];
}) {
  const router = useRouter();
  const [invitations, setInvitations] = useState(initialInvitations);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState("");
  const themesByCategory = groupThemesByCategory(themes);

  function shareInvitation(invitation: Invitation) {
    const invitationUrl = new URL(`/undangan/${encodeURIComponent(invitation.slug)}`, window.location.origin).toString();
    const message = buildWeddingInvitationMessage(invitationUrl);
    window.location.assign(buildWhatsAppShareUrl(null, message));
  }

  async function logout() {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (!response.ok) {
      setError("Logout gagal. Silakan coba kembali.");
      return;
    }
    router.push("/");
    router.refresh();
  }

  async function buyPlan(planId: string) {
    setError("");
    setPending(true);
    try {
      const response = await sessionFetch("/api/account/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Pembayaran gagal dibuat.");
      setCheckoutUrl(result.redirectUrl);
    } catch (checkoutError) {
      setError(checkoutError instanceof Error ? checkoutError.message : "Pembayaran gagal dibuat.");
      setPending(false);
    }
  }

  async function createInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setPending(true);
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      const response = await sessionFetch("/api/account/invitations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: formData.get("title"),
          themeId: formData.get("themeId"),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Undangan gagal dibuat.");
      const invitation = result.invitation as Invitation;
      setInvitations((current) => [invitation, ...current]);
      setNotice("Undangan berhasil dibuat. Lengkapi pengaturan dan publikasikan.");
      form.reset();
      router.refresh();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Undangan gagal dibuat.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f8f4ec]">
      <nav className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-4 border-b border-[#dfd5c4] bg-white/95 px-5 py-4 backdrop-blur">
        <Link href="/" className="flex items-center gap-2 font-[family-name:var(--font-cormorant)] text-2xl font-semibold">
          <Image src="/logo-satu-moment.svg" alt="" width={36} height={36} className="size-9 rounded-lg" />
          <span>Satu Moment</span>
        </Link>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-[#756e63]">{email}</span>
          <Button type="button" onClick={logout} className="rounded-full border border-[#d7cbb7] px-4 py-2">Keluar</Button>
        </div>
      </nav>
      <div className="mx-auto max-w-7xl px-5 py-8">
        <header className="mb-7">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Dashboard pelanggan</p>
          <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Pengaturan undangan</h1>
          <p className="mt-2 text-sm text-[#756e63]">Pilih plan, atur detail acara, lalu bagikan tautan undangan yang hanya dapat dilihat tamu.</p>
        </header>
        {error && <SweetAlertNotice message={error} icon="error" />}
        {notice && <SweetAlertNotice message={notice} icon="success" />}
        {checkoutUrl && <a href={checkoutUrl} className="mb-4 inline-block rounded-full bg-[#9b4e3f] px-5 py-3 text-sm font-semibold text-white">Lanjutkan ke pembayaran DOKU</a>}

        {activeSubscription ? (
          <section className="rounded-3xl border border-[#d9e4d3] bg-[#f1f6ee] p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-[#52644b]">Plan aktif</p>
            <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold text-[#334c2c]">{activeSubscription.plan.name}</h2>
              <p className="text-sm text-[#52644b]">Maksimal {activeSubscription.plan.guestLimit} tamu personal · berlaku sampai {formatDate(activeSubscription.endsAt)}</p>
            </div>
          </section>
        ) : (
          <section>
            <h2 className="font-[family-name:var(--font-cormorant)] text-3xl font-semibold">Pilih paket undangan</h2>
            <p className="mt-1 text-sm text-[#756e63]">Paket berlaku bulanan atau tahunan. Kapasitas menghitung jumlah tamu/link personal per acara.</p>
            {plans.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-[#dfd5c4] bg-white p-5 text-sm text-[#756e63]">Paket belum tersedia. Admin perlu mengatur harga dan mengaktifkan plan terlebih dahulu.</p>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {plans.map((plan) => (
                  <article key={plan.id} className="rounded-3xl border border-[#dfd5c4] bg-white p-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#9b4e3f]">{plan.interval === "YEAR" ? "Tahunan" : "Bulanan"}</p>
                    <h3 className="mt-2 font-[family-name:var(--font-cormorant)] text-3xl font-semibold">{plan.guestLimit} tamu</h3>
                    <p className="mt-2 text-2xl font-semibold">{new Intl.NumberFormat("id-ID", { style: "currency", currency: plan.currency, maximumFractionDigits: 0 }).format(plan.effectivePrice ?? plan.price)}</p>
                    {plan.discountActive && (
                      <p className="mt-1 text-xs text-[#827866]">
                        <span className="line-through">{new Intl.NumberFormat("id-ID", { style: "currency", currency: plan.currency, maximumFractionDigits: 0 }).format(plan.originalPrice ?? plan.price)}</span>
                        <span className="ml-2 font-semibold text-[#9b4e3f]">Hemat {new Intl.NumberFormat("id-ID", { style: "currency", currency: plan.currency, maximumFractionDigits: 0 }).format(plan.discountAmount ?? 0)}</span>
                      </p>
                    )}
                    <p className="mt-1 text-xs text-[#827866]">per {plan.interval === "YEAR" ? "tahun" : "bulan"}</p>
                    {plan.description && <p className="mt-3 text-sm text-[#756e63]">{plan.description}</p>}
                    <Button disabled={pending} onClick={() => buyPlan(plan.id)} className="mt-5 w-full rounded-full bg-[#9b4e3f] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
                      {pending ? "Menyiapkan pembayaran..." : "Pilih & bayar dengan DOKU"}
                    </Button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {pendingPayments.length > 0 && !activeSubscription && (
          <section className="mt-6 rounded-3xl border border-[#ead9b5] bg-[#fff9eb] p-5">
            <h2 className="font-semibold">Pembayaran tertunda</h2>
            {pendingPayments.map((payment) => (
              <div key={payment.id} className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                <span>{payment.plan.name}</span>
                {payment.checkoutUrl && <a href={payment.checkoutUrl} className="rounded-full bg-[#9b4e3f] px-4 py-2 font-semibold text-white">Lanjutkan pembayaran</a>}
              </div>
            ))}
          </section>
        )}

        <section className="mt-9">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9b4e3f]">Galeri tema</p>
              <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-3xl font-semibold">Lihat demo setiap tema</h2>
              <p className="mt-1 text-sm text-[#756e63]">Buka preview untuk melihat contoh tampilan undangan sebelum memilihnya.</p>
            </div>
            <Link href="/#tema" className="text-sm font-semibold text-[#9b4e3f] underline">Semua tema</Link>
          </div>
          {themes.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-[#dfd5c4] bg-white p-5 text-sm text-[#756e63]">Belum ada tema aktif untuk ditampilkan.</p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {themes.map((theme) => (
                <article key={theme.id} className="overflow-hidden rounded-3xl border border-[#dfd5c4] bg-white">
                  <div className="relative aspect-[1.65] bg-[#eee8de]">
                    {theme.previewUrl && (
                      <Image src={theme.previewUrl} alt={`Demo tema ${theme.name}`} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" unoptimized className="object-cover" />
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-3 p-4">
                    <h3 className="font-[family-name:var(--font-cormorant)] text-xl font-semibold">{theme.name}</h3>
                    <Link href={`/preview?tema=${encodeURIComponent(theme.slug)}`} target="_blank" rel="noreferrer" className="shrink-0 rounded-full bg-[#9b4e3f] px-4 py-2 text-xs font-semibold text-white">
                      Lihat demo
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="mt-9">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9b4e3f]">Undangan saya</p>
              <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-3xl font-semibold">Acara &amp; pengaturan</h2>
            </div>
            <span className="text-sm text-[#827866]">Menampilkan hingga 20 acara terbaru</span>
          </div>
          {activeSubscription && themes.length > 0 && (
            <form onSubmit={createInvitation} className="mt-4 grid gap-3 rounded-3xl border border-[#dfd5c4] bg-white p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <label className="block text-sm">Nama acara<Input name="title" required minLength={2} maxLength={120} className={fieldClass} placeholder="Pernikahan Andi & Siti" /></label>
              <label className="block text-sm">Tema<NativeSelect name="themeId" required className={fieldClass}>{Object.entries(themesByCategory).map(([category, options]) => <optgroup key={category} label={category}>{options.map((theme) => <option key={theme.id} value={theme.id}>{theme.name}</option>)}</optgroup>)}</NativeSelect></label>
              <Button disabled={pending} className="rounded-full bg-[#9b4e3f] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">Buat undangan</Button>
            </form>
          )}
          {invitations.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-[#dfd5c4] bg-white p-5 text-sm text-[#756e63]">{activeSubscription ? "Buat undangan pertama dari formulir di atas." : "Pilih plan dan selesaikan pembayaran untuk mulai membuat undangan."}</p>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-2xl border border-[#dfd5c4] bg-white">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead className="bg-[#f5efe5] text-xs uppercase tracking-wide text-[#756e63]">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Acara</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Tautan</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eee8de]">
                  {invitations.map((invitation) => (
                    <tr key={invitation.id} className="align-top">
                      <th scope="row" className="px-4 py-4 font-semibold text-[#2d261f]">
                        {invitation.title}
                        <p className="mt-1 text-xs font-normal text-[#827866]">/undangan/{invitation.slug}</p>
                      </th>
                      <td className="px-4 py-4">
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${invitation.status === "PUBLISHED" ? "bg-[#e2ecdf] text-[#46613d]" : "bg-[#eee8de] text-[#756e63]"}`}>
                          {invitation.status === "PUBLISHED" ? "Tayang" : invitation.status === "ARCHIVED" ? "Diarsipkan" : "Draft"}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        {invitation.status === "PUBLISHED"
                          ? <Link href={`/undangan/${invitation.slug}`} target="_blank" className="text-xs font-semibold text-[#9b4e3f] underline">Buka undangan</Link>
                          : <span className="text-xs text-[#827866]">Terbitkan untuk mengaktifkan</span>}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap gap-2">
                          <Link href={`/akun/undangan/${invitation.id}`} className="rounded-full bg-[#9b4e3f] px-3 py-1.5 text-xs font-semibold text-white">Atur detail</Link>
                          <Link href={`/akun/undangan/${invitation.id}/tamu`} className="rounded-full border border-[#d7cbb7] px-3 py-1.5 text-xs font-semibold">Kelola tamu</Link>
                          {invitation.status === "PUBLISHED" && (
                            <button type="button" onClick={() => shareInvitation(invitation)} className="rounded-full bg-[#25d366] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1fb95a]">
                              Bagikan via WhatsApp
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
