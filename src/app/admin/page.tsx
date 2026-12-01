import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { and, count, desc, eq, gt, isNull, lte, notExists, sum } from "drizzle-orm";
import AdminNav from "./admin-nav";
import { getAdminSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { invitationThemes, invitations as invitationTable, payments, subscriptionPlans, subscriptions, users } from "@/lib/db/schema";
import { getIntegrationSettingsSummary } from "@/lib/integration-settings";

function formatCurrency(value: number | null) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value ?? 0);
}

function formatDate(value: Date) {
  return value.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

async function AdminDashboardContent() {
  await connection();
  const admin = await getAdminSession();
  if (!admin) redirect("/admin/login");

  const now = new Date();
  const weekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const activeSubscriptionQuery = db
    .select({ id: subscriptions.id })
    .from(subscriptions)
    .where(and(
      eq(subscriptions.userId, users.id),
      eq(subscriptions.isActive, true),
      gt(subscriptions.endsAt, now),
    ));
  const paidRevenueQuery = db
    .select({ total: sum(payments.amount) })
    .from(payments)
    .where(eq(payments.status, "PAID"));
  const [
    customers,
    inactiveCustomers,
    invitations,
    publishedInvitations,
    draftInvitations,
    themes,
    activeThemes,
    plans,
    activePlans,
    activeSubscriptions,
    expiringSubscriptions,
    expiredSubscriptions,
    pendingPayments,
    paidRevenue,
    recentPayments,
  ] = await Promise.all([
    db.select({ value: count() }).from(users).where(and(eq(users.role, "CUSTOMER"), isNull(users.deletedAt))).then(([row]) => row.value),
    db.select({ value: count() }).from(users).where(and(
      eq(users.role, "CUSTOMER"),
      isNull(users.deletedAt),
      notExists(activeSubscriptionQuery),
    )).then(([row]) => row.value),
    db.select({ value: count() }).from(invitationTable).where(isNull(invitationTable.deletedAt)).then(([row]) => row.value),
    db.select({ value: count() }).from(invitationTable).where(and(eq(invitationTable.status, "PUBLISHED"), isNull(invitationTable.deletedAt))).then(([row]) => row.value),
    db.select({ value: count() }).from(invitationTable).where(and(eq(invitationTable.status, "DRAFT"), isNull(invitationTable.deletedAt))).then(([row]) => row.value),
    db.select({ value: count() }).from(invitationThemes).where(isNull(invitationThemes.deletedAt)).then(([row]) => row.value),
    db.select({ value: count() }).from(invitationThemes).where(and(eq(invitationThemes.isActive, true), isNull(invitationThemes.deletedAt))).then(([row]) => row.value),
    db.select({ value: count() }).from(subscriptionPlans).then(([row]) => row.value),
    db.select({ value: count() }).from(subscriptionPlans).where(and(eq(subscriptionPlans.isActive, true), gt(subscriptionPlans.price, 0))).then(([row]) => row.value),
    db.select({ value: count() }).from(subscriptions).where(and(eq(subscriptions.isActive, true), gt(subscriptions.endsAt, now))).then(([row]) => row.value),
    db.select({ value: count() }).from(subscriptions).where(and(eq(subscriptions.isActive, true), gt(subscriptions.endsAt, now), lte(subscriptions.endsAt, weekLater))).then(([row]) => row.value),
    db.select({ value: count() }).from(subscriptions).where(lte(subscriptions.endsAt, now)).then(([row]) => row.value),
    db.select({ value: count() }).from(payments).where(eq(payments.status, "PENDING")).then(([row]) => row.value),
    paidRevenueQuery.then(([row]) => Number(row.total ?? 0)),
    db.query.payments.findMany({
      orderBy: [desc(payments.createdAt)],
      limit: 8,
      with: {
        subscription: {
          with: {
            user: { columns: { name: true, email: true } },
            plan: { columns: { name: true } },
          },
        },
      },
    }),
  ]);
  const metrics = [
    { label: "Pelanggan", value: customers, note: `${inactiveCustomers} tanpa paket aktif`, href: "/admin/pelanggan", color: "text-[#2d261f]" },
    { label: "Langganan aktif", value: activeSubscriptions, note: `${expiringSubscriptions} berakhir dalam 7 hari`, href: "/admin/langganan?status=active", color: "text-[#46613d]" },
    { label: "Pembayaran tertunda", value: pendingPayments, note: "Menunggu konfirmasi gateway", href: "/admin/pembayaran?status=PENDING", color: "text-[#8b6723]" },
    { label: "Pendapatan terkonfirmasi", value: formatCurrency(paidRevenue), note: "Akumulasi pembayaran berhasil", href: "/admin/pembayaran?status=PAID", color: "text-[#46613d]" },
    { label: "Undangan", value: invitations, note: `${publishedInvitations} tayang · ${draftInvitations} draft`, href: "/admin/undangan", color: "text-[#2d261f]" },
    { label: "Tema aktif", value: activeThemes, note: `${themes} tema tersimpan`, href: "/admin/themes", color: "text-[#2d261f]" },
    { label: "Paket aktif", value: activePlans, note: `${plans} paket terdaftar`, href: "/admin/plans", color: "text-[#2d261f]" },
    { label: "Paket kedaluwarsa", value: expiredSubscriptions, note: "Bisa difilter dari menu langganan", href: "/admin/langganan?status=expired", color: "text-[#827866]" },
  ];

  const integrationSettings = await getIntegrationSettingsSummary();
  const integrations = [
    { name: "Email OTP", configured: integrationSettings.email.configured, detail: "Dikelola dari Pengaturan integrasi" },
    { name: "Midtrans", configured: integrationSettings.midtrans.configured, detail: "Dikelola dari Pengaturan integrasi" },
    {
      name: "Penyimpanan media",
      configured: integrationSettings.mediaStorage.configured,
      detail: integrationSettings.mediaStorage.provider === "local"
        ? "Local"
        : integrationSettings.mediaStorage.provider === "vercel_blob"
          ? "Vercel Blob"
          : "S3-compatible",
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8f4ec]">
      <AdminNav />
      <main className="mx-auto max-w-7xl px-5 py-8">
        <header className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Ringkasan admin</p>
          <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Dashboard Nusantara Wedding</h1>
          <p className="mt-2 text-sm text-[#756e63]">Pantau pelanggan, paket, transaksi, dan undangan dari satu tempat.</p>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => (
            <Link key={metric.label} href={metric.href} className="rounded-2xl border border-[#dfd5c4] bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md">
              <p className="text-xs font-medium text-[#827866]">{metric.label}</p>
              <p className={`mt-2 text-3xl font-semibold ${metric.color}`}>{metric.value}</p>
              <p className="mt-1 text-xs text-[#827866]">{metric.note}</p>
            </Link>
          ))}
        </section>

        <section className="mt-7 grid gap-5 lg:grid-cols-[1.4fr_.8fr]">
          <div className="overflow-hidden rounded-2xl border border-[#dfd5c4] bg-white">
            <div className="flex items-center justify-between border-b border-[#eee8de] px-5 py-4">
              <div>
                <h2 className="font-semibold">Transaksi terbaru</h2>
                <p className="mt-1 text-xs text-[#827866]">Status transaksi diperbarui melalui notifikasi Midtrans.</p>
              </div>
              <Link href="/admin/pembayaran" className="text-xs font-semibold text-[#9b4e3f]">Lihat semua</Link>
            </div>
            <div className="divide-y divide-[#eee8de]">
              {recentPayments.map((payment) => (
                <div key={payment.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm">
                  <div>
                    <p className="font-medium">{payment.subscription.user.name} <span className="font-normal text-[#827866]">· {payment.subscription.plan.name}</span></p>
                    <p className="mt-1 text-xs text-[#827866]">{payment.subscription.user.email} · {formatDate(payment.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{formatCurrency(payment.amount)}</p>
                    <p className={`mt-1 text-xs ${payment.status === "PAID" ? "text-[#46613d]" : payment.status === "PENDING" ? "text-[#8b6723]" : "text-[#827866]"}`}>{payment.status}</p>
                  </div>
                </div>
              ))}
              {recentPayments.length === 0 && <p className="px-5 py-8 text-center text-sm text-[#827866]">Belum ada transaksi.</p>}
            </div>
          </div>

          <aside className="rounded-2xl border border-[#dfd5c4] bg-white p-5">
            <h2 className="font-semibold">Status integrasi</h2>
            <p className="mt-1 text-xs text-[#827866]">Atur kredensial dari menu pengaturan integrasi.</p>
            <div className="mt-4 space-y-3">
              {integrations.map((integration) => (
                <div key={integration.name} className="flex items-start justify-between gap-3 border-b border-[#eee8de] pb-3 last:border-0 last:pb-0">
                  <div>
                    <p className="text-sm font-medium">{integration.name}</p>
                    <p className="mt-1 text-xs text-[#827866]">{integration.detail}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${integration.configured ? "bg-[#e2ecdf] text-[#46613d]" : "bg-[#fff3d3] text-[#8b6723]"}`}>
                    {integration.configured ? "Siap" : "Belum diatur"}
                  </span>
                </div>
              ))}
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
}

export default function AdminDashboardPage() {
  return <Suspense fallback={<main className="p-8 text-sm text-[#756e63]">Memuat dashboard...</main>}><AdminDashboardContent /></Suspense>;
}
