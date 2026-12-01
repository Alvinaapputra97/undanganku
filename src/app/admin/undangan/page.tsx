import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { and, asc, desc, eq, ilike, isNull, or } from "drizzle-orm";
import AdminNav from "../admin-nav";
import InvitationManager from "./invitation-manager";
import { getAdminSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { invitationStatus, invitations as invitationTable, invitationThemes, users } from "@/lib/db/schema";

type SearchParams = { status?: string | string[]; q?: string | string[] };

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function InvitationsContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await connection();
  if (!(await getAdminSession())) redirect("/admin/login");
  const params = await searchParams;
  const requestedStatus = firstParam(params.status) ?? "all";
  const status = invitationStatus.enumValues.includes(requestedStatus as typeof invitationStatus.enumValues[number])
    ? requestedStatus as typeof invitationStatus.enumValues[number]
    : "all";
  const search = (firstParam(params.q) ?? "").trim().slice(0, 100);
  const invitationConditions = and(
    isNull(invitationTable.deletedAt),
    status === "all" ? undefined : eq(invitationTable.status, status),
    search ? or(ilike(invitationTable.title, `%${search}%`), ilike(invitationTable.slug, `%${search}%`)) : undefined,
  );
  const [invitationRows, customers, themes] = await Promise.all([
    db.query.invitations.findMany({
      where: invitationConditions,
      orderBy: [desc(invitationTable.createdAt)],
      limit: 100,
      with: {
        owner: { columns: { name: true, email: true } },
        theme: { columns: { id: true, name: true } },
      },
    }),
    db.select({ id: users.id, name: users.name, email: users.email }).from(users)
      .where(and(eq(users.role, "CUSTOMER"), isNull(users.deletedAt)))
      .orderBy(asc(users.name)).limit(1000),
    db.select({ id: invitationThemes.id, name: invitationThemes.name }).from(invitationThemes)
      .where(and(eq(invitationThemes.isActive, true), isNull(invitationThemes.deletedAt)))
      .orderBy(asc(invitationThemes.name)),
  ]);

  return (
    <div className="min-h-screen bg-[#f8f4ec]">
      <AdminNav />
      <main className="mx-auto max-w-7xl px-5 py-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Konten pelanggan</p>
        <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Undangan pelanggan</h1>
        <form method="get" className="mt-5 flex flex-wrap gap-3">
          <Input type="search" name="q" defaultValue={search} placeholder="Cari judul atau slug" className="min-w-52 rounded-xl border border-[#ded4c2] bg-white px-4 py-2.5 text-sm" />
          <NativeSelect name="status" defaultValue={status} className="rounded-xl border border-[#ded4c2] bg-white px-4 py-2.5 text-sm">
            <option value="all">Semua status</option>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Tayang</option>
            <option value="ARCHIVED">Diarsipkan</option>
          </NativeSelect>
          <Button className="rounded-full bg-[#9b4e3f] px-5 py-2.5 text-sm font-semibold text-white">Filter</Button>
        </form>
        <InvitationManager invitations={invitationRows} customers={customers} themes={themes} />
      </main>
    </div>
  );
}

export default function InvitationsPage({ searchParams }: PageProps<"/admin/undangan">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat undangan...</p>}>
      <InvitationsContent searchParams={searchParams} />
    </Suspense>
  );
}
