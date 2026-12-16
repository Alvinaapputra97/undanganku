import { count, desc, eq } from "drizzle-orm";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import AdminNav from "../admin-nav";
import { getAdminSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { auditLogs, users } from "@/lib/db/schema";

const pageSize = 50;
const entities = ["USER", "CUSTOMER", "SUBSCRIPTION", "PAYMENT", "PLAN", "SETTINGS", "GUEST", "INVITATION", "THEME"] as const;

type SearchParams = {
  entity?: string | string[];
  page?: string | string[];
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function dateLabel(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(date);
}

async function AuditTrailContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await connection();
  if (!(await getAdminSession())) redirect("/admin/login");

  const params = await searchParams;
  const requestedEntity = firstParam(params.entity) ?? "all";
  const entity = entities.includes(requestedEntity as (typeof entities)[number]) ? requestedEntity : "all";
  const requestedPage = Number.parseInt(firstParam(params.page) ?? "1", 10);
  const page = Number.isFinite(requestedPage) ? Math.max(1, requestedPage) : 1;
  const where = entity === "all" ? undefined : eq(auditLogs.entity, entity);
  const [totalRow] = await db.select({ value: count() }).from(auditLogs).where(where);
  const total = totalRow.value;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, pageCount);
  const events = await db.select({
      id: auditLogs.id,
      actorName: users.name,
      actorEmail: users.email,
      action: auditLogs.action,
      entity: auditLogs.entity,
      entityId: auditLogs.entityId,
      metadata: auditLogs.metadata,
      ipAddress: auditLogs.ipAddress,
      userAgent: auditLogs.userAgent,
      createdAt: auditLogs.createdAt,
    })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.actorId, users.id))
      .where(where)
      .orderBy(desc(auditLogs.createdAt))
      .limit(pageSize)
      .offset((currentPage - 1) * pageSize);
  const pageHref = (target: number) => {
    const query = new URLSearchParams();
    if (entity !== "all") query.set("entity", entity);
    query.set("page", String(target));
    return `/admin/audit-trail?${query.toString()}`;
  };

  return (
    <div className="min-h-screen bg-[#f8f4ec]">
      <AdminNav />
      <main className="mx-auto max-w-7xl px-5 py-8">
        <header className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Keamanan & kepatuhan</p>
          <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Audit trail</h1>
          <p className="mt-2 text-sm text-[#756e63]">Riwayat perubahan akun, transaksi, langganan, dan data admin.</p>
          <p className="mt-1 text-xs text-[#827866]">Riwayat audit bersifat permanen dan tidak dapat dihapus agar jejak keamanan tetap utuh.</p>
        </header>

        <form method="get" className="mb-4 flex flex-wrap gap-3 rounded-2xl border border-[#dfd5c4] bg-white p-4">
          <NativeSelect name="entity" defaultValue={entity} className="rounded-xl border border-[#ded4c2] bg-white px-4 py-2.5 text-sm">
            <option value="all">Semua jenis aktivitas</option>
            {entities.map((item) => <option key={item} value={item}>{item}</option>)}
          </NativeSelect>
          <Button className="rounded-full bg-[#9b4e3f] px-5 py-2.5 text-sm font-semibold text-white">Terapkan</Button>
        </form>

        <section className="overflow-hidden rounded-2xl border border-[#dfd5c4] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead className="bg-[#f5efe5] text-xs uppercase tracking-wide text-[#756e63]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Waktu</th>
                  <th className="px-4 py-3 font-semibold">Admin / aktor</th>
                  <th className="px-4 py-3 font-semibold">Aksi</th>
                  <th className="px-4 py-3 font-semibold">Objek</th>
                  <th className="px-4 py-3 font-semibold">Detail aman</th>
                  <th className="px-4 py-3 font-semibold">Request</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eee8de]">
                {events.slice(0, pageSize).map((event) => (
                  <tr key={event.id} className="align-top">
                    <td className="whitespace-nowrap px-4 py-4 text-xs text-[#514940]">{dateLabel(event.createdAt)}</td>
                    <td className="px-4 py-4">
                      <p className="font-medium">{event.actorName ?? "System / akun dihapus"}</p>
                      {event.actorEmail && <p className="mt-1 text-xs text-[#827866]">{event.actorEmail}</p>}
                    </td>
                    <td className="px-4 py-4">
                      <span className="rounded-full bg-[#f5efe5] px-2.5 py-1 text-xs font-semibold text-[#514940]">{event.action}</span>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-medium">{event.entity}</p>
                      <p className="mt-1 max-w-48 break-all text-xs text-[#827866]">{event.entityId ?? "—"}</p>
                    </td>
                    <td className="max-w-80 px-4 py-4 text-xs text-[#514940]">
                      <pre className="whitespace-pre-wrap break-words font-sans">{event.metadata ? JSON.stringify(event.metadata, null, 2).slice(0, 800) : "—"}</pre>
                    </td>
                    <td className="px-4 py-4 text-xs text-[#827866]">
                      <p>{event.ipAddress ?? "IP tidak dicatat"}</p>
                      {event.userAgent && <p className="mt-1 max-w-56 break-words">{event.userAgent.slice(0, 160)}</p>}
                    </td>
                  </tr>
                ))}
                {events.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-[#827866]">Belum ada aktivitas pada filter ini.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eee8de] px-4 py-3 text-xs text-[#756e63]">
            <span>{total} aktivitas · Halaman {currentPage} dari {pageCount}</span>
            <div className="flex gap-2">
              {currentPage > 1 && <Link href={pageHref(currentPage - 1)} className="rounded-full border border-[#d7cbb7] px-3 py-1.5">Sebelumnya</Link>}
              {currentPage < pageCount && <Link href={pageHref(currentPage + 1)} className="rounded-full border border-[#d7cbb7] px-3 py-1.5">Berikutnya</Link>}
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}

export default function AuditTrailPage({ searchParams }: PageProps<"/admin/audit-trail">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat audit trail...</p>}>
      <AuditTrailContent searchParams={searchParams} />
    </Suspense>
  );
}
