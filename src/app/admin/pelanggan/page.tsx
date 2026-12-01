import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { and, count, desc, eq, exists, gt, ilike, isNotNull, isNull, not, or } from "drizzle-orm";
import AdminNav from "../admin-nav";
import { CreateCustomerForm, CustomerActions } from "./customer-actions";
import { getAdminSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { payments, subscriptions, users } from "@/lib/db/schema";

const pageSize = 25;

type SearchParams = {
  q?: string | string[];
  status?: string | string[];
  page?: string | string[];
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function dateLabel(date: Date) {
  return date.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

async function CustomerContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await connection();
  const admin = await getAdminSession();
  if (!admin) redirect("/admin/login");

  const params = await searchParams;
  const search = (firstParam(params.q) ?? "").trim().slice(0, 100);
  const requestedStatus = firstParam(params.status) ?? "all";
  const status = ["active", "inactive", "pending", "trash"].includes(requestedStatus) ? requestedStatus : "all";
  const requestedPage = Number.parseInt(firstParam(params.page) ?? "1", 10);
  const now = new Date();
  const page = Number.isFinite(requestedPage) ? Math.max(1, requestedPage) : 1;
  const activeCustomerWhere = and(eq(users.role, "CUSTOMER"), isNull(users.deletedAt));
  const trashCustomerWhere = and(eq(users.role, "CUSTOMER"), isNotNull(users.deletedAt));
  const baseWhere = status === "trash" ? trashCustomerWhere : activeCustomerWhere;
  const activeSubscription = db.select({ id: subscriptions.id }).from(subscriptions).where(and(
    eq(subscriptions.userId, users.id),
    eq(subscriptions.isActive, true),
    gt(subscriptions.endsAt, now),
  ));
  const pendingSubscription = db
    .select({ id: subscriptions.id })
    .from(subscriptions)
    .innerJoin(payments, eq(payments.subscriptionId, subscriptions.id))
    .where(and(
      eq(subscriptions.userId, users.id),
      eq(subscriptions.isActive, false),
      eq(payments.status, "PENDING"),
    ));
  const searchFilter = search
    ? or(
        ilike(users.name, `%${search}%`),
        ilike(users.email, `%${search}%`),
        ilike(users.whatsapp, `%${search}%`),
      )
    : undefined;
  const statusFilter = status === "active"
    ? exists(activeSubscription)
    : status === "pending"
      ? and(exists(pendingSubscription), not(exists(activeSubscription)))
      : status === "inactive"
        ? and(not(exists(activeSubscription)), not(exists(pendingSubscription)))
        : undefined;
  const where = and(baseWhere, searchFilter, statusFilter);
  const activeWhere = and(activeCustomerWhere, exists(activeSubscription));
  const pendingWhere = and(activeCustomerWhere, exists(pendingSubscription), not(exists(activeSubscription)));

  const [totalCustomers, activeCustomers, pendingCustomers, filteredCount] = await Promise.all([
    db.select({ value: count() }).from(users).where(activeCustomerWhere).then(([row]) => row.value),
    db.select({ value: count() }).from(users).where(activeWhere).then(([row]) => row.value),
    db.select({ value: count() }).from(users).where(pendingWhere).then(([row]) => row.value),
    db.select({ value: count() }).from(users).where(where).then(([row]) => row.value),
  ]);
  const pageCount = Math.max(1, Math.ceil(filteredCount / pageSize));
  const currentPage = Math.min(page, pageCount);
  const customers = await db.query.users.findMany({
    where,
    orderBy: [desc(users.createdAt)],
    offset: (currentPage - 1) * pageSize,
    limit: pageSize,
    columns: {
      id: true,
      name: true,
      email: true,
      whatsapp: true,
      createdAt: true,
      passwordHash: true,
      deletedAt: true,
    },
    with: {
      accounts: { columns: { provider: true } },
      subscriptions: {
        orderBy: [desc(subscriptions.createdAt)],
        with: {
          plan: { columns: { name: true, interval: true, guestLimit: true } },
          payments: {
            where: eq(payments.status, "PENDING"),
            columns: { id: true },
            limit: 1,
          },
        },
      },
    },
  });

  const queryString = new URLSearchParams();
  if (search) queryString.set("q", search);
  if (status !== "all") queryString.set("status", status);
  const paginationHref = (targetPage: number) => {
    const next = new URLSearchParams(queryString);
    next.set("page", String(targetPage));
    return `/admin/pelanggan?${next.toString()}`;
  };

  return (
    <>
      <AdminNav />
      <main className="mx-auto max-w-7xl px-5 py-8">
        <header className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Manajemen pelanggan</p>
          <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Pelanggan &amp; status paket</h1>
          <p className="mt-2 text-sm text-[#756e63]">Status di bawah menunjukkan status langganan, bukan aktivitas login terakhir.</p>
        </header>

        <section className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Total pelanggan", value: totalCustomers, color: "text-[#2d261f]" },
            { label: "Paket aktif", value: activeCustomers, color: "text-[#46613d]" },
            { label: "Menunggu pembayaran", value: pendingCustomers, color: "text-[#8b6723]" },
            { label: "Tidak aktif", value: totalCustomers - activeCustomers - pendingCustomers, color: "text-[#827866]" },
          ].map((item) => (
            <article key={item.label} className="rounded-2xl border border-[#dfd5c4] bg-white p-5">
              <p className="text-xs font-medium text-[#827866]">{item.label}</p>
              <p className={`mt-1 text-3xl font-semibold ${item.color}`}>{item.value}</p>
            </article>
          ))}
        </section>

        <CreateCustomerForm />

        <form method="get" className="mb-4 flex flex-wrap gap-3 rounded-2xl border border-[#dfd5c4] bg-white p-4">
          <Input
            type="search"
            name="q"
            defaultValue={search}
            placeholder="Cari nama, email, atau telepon"
            className="min-w-52 flex-1 rounded-xl border border-[#ded4c2] px-4 py-2.5 text-sm outline-none focus:border-[#9b4e3f]"
          />
          <NativeSelect name="status" defaultValue={status} className="rounded-xl border border-[#ded4c2] bg-white px-4 py-2.5 text-sm">
            <option value="all">Semua status paket</option>
            <option value="active">Paket aktif</option>
            <option value="pending">Menunggu pembayaran</option>
            <option value="inactive">Tidak aktif</option>
            <option value="trash">Trash</option>
          </NativeSelect>
          <Button className="rounded-full bg-[#9b4e3f] px-5 py-2.5 text-sm font-semibold text-white">Terapkan</Button>
        </form>

        <section className="overflow-hidden rounded-2xl border border-[#dfd5c4] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead className="bg-[#f5efe5] text-xs uppercase tracking-wide text-[#756e63]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Pelanggan</th>
                  <th className="px-4 py-3 font-semibold">Daftar / metode</th>
                  <th className="px-4 py-3 font-semibold">Status paket</th>
                  <th className="px-4 py-3 font-semibold">Periode</th>
                  <th className="px-4 py-3 font-semibold">Sisa waktu</th>
                  <th className="px-4 py-3 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eee8de]">
                {customers.map((customer) => {
                  const activeSubscription = customer.subscriptions.find(
                    (subscription) => subscription.isActive && subscription.endsAt > now,
                  );
                  const pendingSubscription = customer.subscriptions.find(
                    (subscription) => !subscription.isActive && subscription.payments.length > 0,
                  );
                  const subscription = activeSubscription ?? pendingSubscription ?? customer.subscriptions[0] ?? null;
                  const label = activeSubscription ? "Aktif" : pendingSubscription ? "Menunggu pembayaran" : "Tidak aktif";
                  const daysRemaining = activeSubscription
                    ? Math.max(0, Math.ceil((activeSubscription.endsAt.getTime() - now.getTime()) / 86_400_000))
                    : null;
                  return (
                    <tr key={customer.id} className="align-top">
                      <td className="px-4 py-4">
                        <p className="font-semibold text-[#2d261f]">{customer.name}</p>
                        <p className="mt-1 text-xs text-[#756e63]">{customer.email}</p>
                        <p className="mt-1 text-xs text-[#827866]">{customer.whatsapp || "Nomor telepon belum diisi"}</p>
                      </td>
                      <td className="px-4 py-4 text-[#514940]">
                        <p>{dateLabel(customer.createdAt)}</p>
                        <p className="mt-1 text-xs text-[#827866]">
                          {customer.passwordHash ? "Email + password" : "Email OTP"}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${customer.deletedAt ? "bg-red-50 text-red-700" : activeSubscription ? "bg-[#e2ecdf] text-[#46613d]" : pendingSubscription ? "bg-[#fff3d3] text-[#8b6723]" : "bg-[#eee8de] text-[#756e63]"}`}>
                          {customer.deletedAt ? "Di trash" : label}
                        </span>
                        <p className="mt-2 font-medium text-[#2d261f]">{subscription?.plan.name ?? "Belum berlangganan"}</p>
                        {subscription && <p className="mt-1 text-xs text-[#827866]">{subscription.plan.guestLimit} tamu · {subscription.plan.interval === "YEAR" ? "Tahunan" : "Bulanan"}</p>}
                      </td>
                      <td className="px-4 py-4 text-[#514940]">
                        {subscription ? (
                          <>
                            <p>{dateLabel(subscription.startsAt)} – {dateLabel(subscription.endsAt)}</p>
                            <p className="mt-1 text-xs text-[#827866]">
                              {activeSubscription ? "Berakhir" : pendingSubscription ? "Belum aktif" : "Berakhir"}
                            </p>
                          </>
                        ) : <span className="text-xs text-[#827866]">Belum ada paket</span>}
                      </td>
                      <td className="px-4 py-4 text-[#514940]">
                        {daysRemaining !== null
                          ? `${daysRemaining} hari`
                          : subscription && subscription.endsAt < now
                            ? `${Math.floor((now.getTime() - subscription.endsAt.getTime()) / 86_400_000)} hari lalu`
                            : "—"}
                      </td>
                      <td className="px-4 py-4">
                        <CustomerActions customer={{
                          id: customer.id,
                          name: customer.name,
                          email: customer.email,
                          phone: customer.whatsapp,
                          inTrash: Boolean(customer.deletedAt),
                        }} />
                      </td>
                    </tr>
                  );
                })}
                {customers.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-[#827866]">Tidak ada pelanggan yang cocok dengan filter.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eee8de] px-4 py-3 text-xs text-[#756e63]">
            <span>{filteredCount} pelanggan · Halaman {currentPage} dari {pageCount}</span>
            <div className="flex gap-2">
              {currentPage > 1 && <Link href={paginationHref(currentPage - 1)} className="rounded-full border border-[#d7cbb7] px-3 py-1.5">Sebelumnya</Link>}
              {currentPage < pageCount && <Link href={paginationHref(currentPage + 1)} className="rounded-full border border-[#d7cbb7] px-3 py-1.5">Berikutnya</Link>}
            </div>
          </footer>
        </section>
      </main>
    </>
  );
}

export default function AdminCustomersPage({ searchParams }: PageProps<"/admin/pelanggan">) {
  return (
    <div className="min-h-screen bg-[#f8f4ec]">
      <Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat daftar pelanggan...</p>}>
        <CustomerContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
