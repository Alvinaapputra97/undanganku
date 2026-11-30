import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import AdminNav from "../admin-nav";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

type SearchParams = { status?: string | string[] };

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function formatDate(value: Date) {
  return value.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

async function SubscriptionContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await connection();
  if (!(await getAdminSession())) redirect("/admin/login");
  const params = await searchParams;
  const status = firstParam(params.status) ?? "all";
  const now = new Date();
  const where = status === "active"
    ? { isActive: true, endsAt: { gt: now } }
    : status === "expired"
      ? { endsAt: { lte: now } }
      : status === "pending"
        ? { isActive: false, payments: { some: { status: "PENDING" as const } } }
      : status === "inactive"
        ? { isActive: false }
        : {};
  const subscriptions = await prisma.subscription.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      user: { select: { name: true, email: true } },
      plan: { select: { name: true, guestLimit: true, interval: true } },
      payments: { where: { status: "PENDING" }, select: { id: true }, take: 1 },
    },
  });

  return (
    <div className="min-h-screen bg-[#f8f4ec]">
      <AdminNav />
      <main className="mx-auto max-w-7xl px-5 py-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Manajemen langganan</p>
        <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Riwayat paket pelanggan</h1>
        <form method="get" className="mt-5 flex flex-wrap gap-3">
          <select name="status" defaultValue={status} className="rounded-xl border border-[#ded4c2] bg-white px-4 py-2.5 text-sm">
            <option value="all">Semua langganan</option>
            <option value="active">Sedang aktif</option>
            <option value="pending">Menunggu pembayaran</option>
            <option value="expired">Kedaluwarsa</option>
            <option value="inactive">Nonaktif</option>
          </select>
          <button className="rounded-full bg-[#9b4e3f] px-5 py-2.5 text-sm font-semibold text-white">Filter</button>
        </form>
        <section className="mt-4 overflow-x-auto rounded-2xl border border-[#dfd5c4] bg-white">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-[#f5efe5] text-xs uppercase text-[#756e63]">
              <tr><th className="px-4 py-3">Pelanggan</th><th className="px-4 py-3">Paket</th><th className="px-4 py-3">Mulai</th><th className="px-4 py-3">Berakhir</th><th className="px-4 py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-[#eee8de]">
              {subscriptions.map((subscription) => {
                const isActive = subscription.isActive && subscription.endsAt > now;
                const isExpired = subscription.endsAt <= now;
                const isPending = !isActive && subscription.payments.length > 0;
                return (
                  <tr key={subscription.id}>
                    <td className="px-4 py-4"><p className="font-medium">{subscription.user.name}</p><p className="mt-1 text-xs text-[#827866]">{subscription.user.email}</p></td>
                    <td className="px-4 py-4">{subscription.plan.name}<p className="mt-1 text-xs text-[#827866]">{subscription.plan.guestLimit} tamu · {subscription.plan.interval === "YEAR" ? "Tahunan" : "Bulanan"}</p></td>
                    <td className="px-4 py-4">{formatDate(subscription.startsAt)}</td>
                    <td className="px-4 py-4">{formatDate(subscription.endsAt)}</td>
                    <td className="px-4 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${isActive ? "bg-[#e2ecdf] text-[#46613d]" : isPending ? "bg-[#fff3d3] text-[#8b6723]" : "bg-[#eee8de] text-[#756e63]"}`}>{isActive ? "Aktif" : isPending ? "Menunggu pembayaran" : isExpired ? "Kedaluwarsa" : "Nonaktif"}</span></td>
                  </tr>
                );
              })}
              {subscriptions.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-[#827866]">Belum ada data langganan.</td></tr>}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}

export default function SubscriptionsPage({ searchParams }: PageProps<"/admin/langganan">) {
  return <Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat langganan...</p>}><SubscriptionContent searchParams={searchParams} /></Suspense>;
}
