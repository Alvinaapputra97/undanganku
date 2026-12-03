import { and, count, desc, eq, ilike, isNotNull, isNull, or, sql } from "drizzle-orm";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import AdminNav from "../admin-nav";
import { UserActions } from "./user-actions";
import { getAdminSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";

const pageSize = 25;

type SearchParams = {
  q?: string | string[];
  role?: string | string[];
  status?: string | string[];
  page?: string | string[];
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function dateLabel(date: Date) {
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

async function UsersContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await connection();
  if (!(await getAdminSession())) redirect("/admin/login");

  const params = await searchParams;
  const search = (firstParam(params.q) ?? "").trim().slice(0, 100);
  const roleValue = firstParam(params.role) ?? "all";
  const role = roleValue === "ADMIN" || roleValue === "CUSTOMER" ? roleValue : "all";
  const statusValue = firstParam(params.status) ?? "active";
  const status = statusValue === "deleted" ? "deleted" : "active";
  const requestedPage = Number.parseInt(firstParam(params.page) ?? "1", 10);
  const page = Number.isFinite(requestedPage) ? Math.max(1, requestedPage) : 1;
  const conditions = [
    status === "deleted" ? isNotNull(users.deletedAt) : isNull(users.deletedAt),
    role === "all" ? undefined : eq(users.role, role),
    search
      ? or(
          ilike(users.name, `%${search}%`),
          ilike(users.email, `%${search}%`),
          ilike(users.whatsapp, `%${search}%`),
        )
      : undefined,
  ];
  const where = and(...conditions);

  const [totalUsers, activeUsers, admins, filteredCount] = await Promise.all([
    db.select({ value: count() }).from(users).then(([row]) => row.value),
    db.select({ value: count() }).from(users).where(isNull(users.deletedAt)).then(([row]) => row.value),
    db.select({ value: count() }).from(users).where(and(eq(users.role, "ADMIN"), isNull(users.deletedAt))).then(([row]) => row.value),
    db.select({ value: count() }).from(users).where(where).then(([row]) => row.value),
  ]);
  const pageCount = Math.max(1, Math.ceil(filteredCount / pageSize));
  const currentPage = Math.min(page, pageCount);
  const accountRows = await db.select({
    id: users.id,
    name: users.name,
    email: users.email,
    phone: users.whatsapp,
    role: users.role,
    emailVerified: users.emailVerified,
    createdAt: users.createdAt,
    deletedAt: users.deletedAt,
    hasPassword: sql<boolean>`${users.passwordHash} IS NOT NULL`,
  }).from(users)
    .where(where)
    .orderBy(desc(users.createdAt))
    .limit(pageSize)
    .offset((currentPage - 1) * pageSize);

  const query = new URLSearchParams();
  if (search) query.set("q", search);
  if (role !== "all") query.set("role", role);
  if (status !== "active") query.set("status", status);
  const pageHref = (target: number) => {
    const next = new URLSearchParams(query);
    next.set("page", String(target));
    return `/admin/pengguna?${next.toString()}`;
  };

  return (
    <div className="min-h-screen bg-[#f8f4ec]">
      <AdminNav />
      <main className="mx-auto max-w-7xl px-5 py-8">
        <header className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Manajemen akun</p>
          <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Pengguna</h1>
          <p className="mt-2 text-sm text-[#756e63]">
            Password tersimpan sebagai hash sehingga password lama tidak dapat dilihat. Admin dapat mengatur password baru untuk akun pelanggan.
          </p>
        </header>

        <section className="mb-5 grid gap-3 sm:grid-cols-3">
          {[
            { label: "Semua akun", value: totalUsers },
            { label: "Akun aktif", value: activeUsers },
            { label: "Admin aktif", value: admins },
          ].map((item) => (
            <article key={item.label} className="rounded-2xl border border-[#dfd5c4] bg-white p-5">
              <p className="text-xs text-[#827866]">{item.label}</p>
              <p className="mt-1 text-3xl font-semibold text-[#2d261f]">{item.value}</p>
            </article>
          ))}
        </section>

        <form method="get" className="mb-4 flex flex-wrap gap-3 rounded-2xl border border-[#dfd5c4] bg-white p-4">
          <Input
            type="search"
            name="q"
            defaultValue={search}
            placeholder="Cari nama, email, atau WhatsApp"
            className="min-w-52 flex-1 rounded-xl border border-[#ded4c2] px-4 py-2.5 text-sm"
          />
          <NativeSelect name="role" defaultValue={role} className="rounded-xl border border-[#ded4c2] bg-white px-4 py-2.5 text-sm">
            <option value="all">Semua role</option>
            <option value="CUSTOMER">Pelanggan</option>
            <option value="ADMIN">Admin</option>
          </NativeSelect>
          <NativeSelect name="status" defaultValue={status} className="rounded-xl border border-[#ded4c2] bg-white px-4 py-2.5 text-sm">
            <option value="active">Akun aktif</option>
            <option value="deleted">Nonaktif / trash</option>
          </NativeSelect>
          <Button className="rounded-full bg-[#9b4e3f] px-5 py-2.5 text-sm font-semibold text-white">Terapkan</Button>
        </form>

        <section className="overflow-hidden rounded-2xl border border-[#dfd5c4] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead className="bg-[#f5efe5] text-xs uppercase tracking-wide text-[#756e63]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Pengguna</th>
                  <th className="px-4 py-3 font-semibold">Role / status</th>
                  <th className="px-4 py-3 font-semibold">Terdaftar</th>
                  <th className="px-4 py-3 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eee8de]">
                {accountRows.map((account) => (
                  <tr key={account.id} className="align-top">
                    <td className="px-4 py-4">
                      <p className="font-semibold text-[#2d261f]">{account.name}</p>
                      <p className="mt-1 text-xs text-[#756e63]">{account.email}</p>
                      <p className="mt-1 text-xs text-[#827866]">{account.phone || "WhatsApp belum diisi"}</p>
                    </td>
                    <td className="px-4 py-4">
                      <span className="rounded-full bg-[#eee8de] px-3 py-1 text-xs font-semibold text-[#514940]">
                        {account.role === "ADMIN" ? "Admin" : "Pelanggan"}
                      </span>
                      <p className="mt-2 text-xs text-[#827866]">
                        {account.deletedAt ? "Nonaktif" : "Aktif"}
                        {" · "}
                        {account.emailVerified ? "Email terverifikasi" : "Email belum terverifikasi"}
                      </p>
                      {account.role === "CUSTOMER" && (
                        <p className="mt-1 text-xs text-[#827866]">
                          {account.hasPassword ? "Password tersedia" : "Login dengan kode email"}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4 text-[#514940]">{dateLabel(account.createdAt)}</td>
                    <td className="px-4 py-4">
                      {account.role === "CUSTOMER" ? (
                        <UserActions user={{
                          id: account.id,
                          name: account.name,
                          email: account.email,
                          phone: account.phone,
                          deleted: Boolean(account.deletedAt),
                        }} />
                      ) : (
                        <p className="max-w-56 text-xs text-[#827866]">
                          Akun admin dilindungi dari perubahan dan penghapusan melalui dashboard pengguna.
                        </p>
                      )}
                    </td>
                  </tr>
                ))}
                {accountRows.length === 0 && (
                  <tr><td colSpan={4} className="px-4 py-10 text-center text-sm text-[#827866]">Tidak ada pengguna yang cocok dengan filter.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eee8de] px-4 py-3 text-xs text-[#756e63]">
            <span>{filteredCount} pengguna · Halaman {currentPage} dari {pageCount}</span>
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

export default function AdminUsersPage({ searchParams }: PageProps<"/admin/pengguna">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat daftar pengguna...</p>}>
      <UsersContent searchParams={searchParams} />
    </Suspense>
  );
}
