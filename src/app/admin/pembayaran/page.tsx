import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import AdminNav from "../admin-nav";
import PaymentActions from "./payment-actions";
import { getAdminSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { paymentStatus, payments } from "@/lib/db/schema";

type SearchParams = { status?: string | string[] };

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function formatCurrency(value: number, currency: string) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
}

function formatDate(value: Date) {
  return value.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

async function PaymentsContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await connection();
  if (!(await getAdminSession())) redirect("/admin/login");
  const params = await searchParams;
  const requestedStatus = firstParam(params.status) ?? "all";
  const status = paymentStatus.enumValues.includes(requestedStatus as (typeof paymentStatus.enumValues)[number])
    ? requestedStatus as (typeof paymentStatus.enumValues)[number]
    : "all";
  const paymentRows = await db.query.payments.findMany({
    where: status === "all" ? undefined : eq(payments.status, status),
    orderBy: [desc(payments.createdAt)],
    limit: 100,
    with: {
      subscription: {
        with: {
          user: { columns: { name: true, email: true } },
          plan: { columns: { name: true } },
        },
      },
    },
  });

  return (
    <div className="min-h-screen bg-[#f8f4ec]">
      <AdminNav />
      <main className="mx-auto max-w-7xl px-5 py-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Manajemen pembayaran</p>
        <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Transaksi paket</h1>
        <form method="get" className="mt-5 flex flex-wrap gap-3">
          <NativeSelect name="status" defaultValue={status} className="rounded-xl border border-[#ded4c2] bg-white px-4 py-2.5 text-sm">
            <option value="all">Semua status</option>
            <option value="PENDING">Menunggu</option>
            <option value="PAID">Berhasil</option>
            <option value="FAILED">Gagal</option>
            <option value="REFUNDED">Refund</option>
            <option value="CANCELLED">Dibatalkan</option>
          </NativeSelect>
          <Button className="rounded-full bg-[#9b4e3f] px-5 py-2.5 text-sm font-semibold text-white">Filter</Button>
        </form>
        <section className="mt-4 overflow-x-auto rounded-2xl border border-[#dfd5c4] bg-white">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="bg-[#f5efe5] text-xs uppercase text-[#756e63]">
              <tr><th className="px-4 py-3">Pelanggan</th><th className="px-4 py-3">Paket</th><th className="px-4 py-3">Jumlah</th><th className="px-4 py-3">Provider / order</th><th className="px-4 py-3">Waktu</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Aksi</th></tr>
            </thead>
            <tbody className="divide-y divide-[#eee8de]">
              {paymentRows.map((payment) => (
                <tr key={payment.id}>
                  <td className="px-4 py-4"><p className="font-medium">{payment.subscription.user.name}</p><p className="mt-1 text-xs text-[#827866]">{payment.subscription.user.email}</p></td>
                  <td className="px-4 py-4">{payment.subscription.plan.name}</td>
                  <td className="px-4 py-4 font-semibold">{formatCurrency(payment.amount, payment.currency)}</td>
                  <td className="px-4 py-4"><p>{payment.provider ?? "—"}</p><p className="mt-1 max-w-48 truncate text-xs text-[#827866]">{payment.providerRef ?? "—"}</p></td>
                  <td className="px-4 py-4">{formatDate(payment.createdAt)}</td>
                  <td className="px-4 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${payment.status === "PAID" ? "bg-[#e2ecdf] text-[#46613d]" : payment.status === "PENDING" ? "bg-[#fff3d3] text-[#8b6723]" : "bg-[#eee8de] text-[#756e63]"}`}>{payment.status}</span></td>
                  <td className="px-4 py-4">
                    {payment.status === "PENDING" && payment.provider === "DOKU"
                      ? payment.providerRequestId
                        ? <PaymentActions paymentId={payment.id} canCancel />
                        : <div className="space-y-2"><span className="block text-xs text-[#756e63]">Order lama: ID request DOKU tidak tersedia</span><PaymentActions paymentId={payment.id} canCancel={false} /></div>
                      : <PaymentActions paymentId={payment.id} canCancel={false} />}
                  </td>
                </tr>
              ))}
              {paymentRows.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-[#827866]">Belum ada transaksi.</td></tr>}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}

export default function PaymentsPage({ searchParams }: PageProps<"/admin/pembayaran">) {
  return <Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat transaksi...</p>}><PaymentsContent searchParams={searchParams} /></Suspense>;
}
