import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { and, asc, desc, eq, gt, inArray, isNull, lte } from "drizzle-orm";
import AdminNav from "../admin-nav";
import SubscriptionManager from "./subscription-manager";
import { getAdminSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { payments, subscriptionPlans, subscriptions as subscriptionTable, users } from "@/lib/db/schema";

type SearchParams = { status?: string | string[] };

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function SubscriptionContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await connection();
  if (!(await getAdminSession())) redirect("/admin/login");
  const params = await searchParams;
  const status = firstParam(params.status) ?? "all";
  const now = new Date();
  const pendingSubscriptionIds = db.select({ id: payments.subscriptionId })
    .from(payments).where(eq(payments.status, "PENDING"));
  const conditions = status === "active"
    ? and(eq(subscriptionTable.isActive, true), gt(subscriptionTable.endsAt, now))
    : status === "expired"
      ? lte(subscriptionTable.endsAt, now)
      : status === "pending"
        ? and(eq(subscriptionTable.isActive, false), inArray(subscriptionTable.id, pendingSubscriptionIds))
        : status === "inactive"
          ? eq(subscriptionTable.isActive, false)
          : undefined;
  const [subscriptionRows, customers, plans] = await Promise.all([
    db.query.subscriptions.findMany({
      where: conditions,
      orderBy: [desc(subscriptionTable.createdAt)],
      limit: 100,
      with: {
        user: { columns: { name: true, email: true } },
        plan: { columns: { name: true, guestLimit: true, interval: true } },
        payments: {
          where: (payment, { eq }) => eq(payment.status, "PENDING"),
          columns: { id: true },
        },
      },
    }),
    db.select({ id: users.id, name: users.name, email: users.email }).from(users)
      .where(and(eq(users.role, "CUSTOMER"), isNull(users.deletedAt)))
      .orderBy(asc(users.name)).limit(1000),
    db.select({
      id: subscriptionPlans.id,
      name: subscriptionPlans.name,
      guestLimit: subscriptionPlans.guestLimit,
      interval: subscriptionPlans.interval,
      isActive: subscriptionPlans.isActive,
    }).from(subscriptionPlans).orderBy(asc(subscriptionPlans.guestLimit), asc(subscriptionPlans.name)),
  ]);
  const rows = subscriptionRows.map((subscription) => ({
    ...subscription,
    startsAt: subscription.startsAt.toISOString(),
    endsAt: subscription.endsAt.toISOString(),
  }));

  return (
    <div className="min-h-screen bg-[#f8f4ec]">
      <AdminNav />
      <main className="mx-auto max-w-7xl px-5 py-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Manajemen langganan</p>
        <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Riwayat paket pelanggan</h1>
        <form method="get" className="mt-5 flex flex-wrap gap-3">
          <NativeSelect name="status" defaultValue={status} className="rounded-xl border border-[#ded4c2] bg-white px-4 py-2.5 text-sm">
            <option value="all">Semua langganan</option>
            <option value="active">Sedang aktif</option>
            <option value="pending">Menunggu pembayaran</option>
            <option value="expired">Kedaluwarsa</option>
            <option value="inactive">Nonaktif</option>
          </NativeSelect>
          <Button className="rounded-full bg-[#9b4e3f] px-5 py-2.5 text-sm font-semibold text-white">Filter</Button>
        </form>
        <SubscriptionManager subscriptions={rows} customers={customers} plans={plans} />
      </main>
    </div>
  );
}

export default function SubscriptionsPage({ searchParams }: PageProps<"/admin/langganan">) {
  return <Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat langganan...</p>}><SubscriptionContent searchParams={searchParams} /></Suspense>;
}
