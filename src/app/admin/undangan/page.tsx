import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { InvitationStatus } from "@prisma/client";
import AdminNav from "../admin-nav";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

type SearchParams = { status?: string | string[]; q?: string | string[] };

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function label(status: InvitationStatus) {
  return status === "PUBLISHED" ? "Tayang" : status === "DRAFT" ? "Draft" : "Diarsipkan";
}

async function InvitationsContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await connection();
  if (!(await getAdminSession())) redirect("/admin/login");
  const params = await searchParams;
  const requestedStatus = firstParam(params.status) ?? "all";
  const status = Object.values(InvitationStatus).includes(requestedStatus as InvitationStatus)
    ? requestedStatus as InvitationStatus
    : "all";
  const search = (firstParam(params.q) ?? "").trim().slice(0, 100);
  const invitations = await prisma.invitation.findMany({
    where: {
      deletedAt: null,
      ...(status === "all" ? {} : { status }),
      ...(search ? { OR: [{ title: { contains: search, mode: "insensitive" } }, { slug: { contains: search, mode: "insensitive" } }] } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      owner: { select: { name: true, email: true } },
      theme: { select: { name: true } },
    },
  });

  return (
    <div className="min-h-screen bg-[#f8f4ec]">
      <AdminNav />
      <main className="mx-auto max-w-7xl px-5 py-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Konten pelanggan</p>
        <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Undangan pelanggan</h1>
        <form method="get" className="mt-5 flex flex-wrap gap-3">
          <input type="search" name="q" defaultValue={search} placeholder="Cari judul atau slug" className="min-w-52 rounded-xl border border-[#ded4c2] bg-white px-4 py-2.5 text-sm" />
          <select name="status" defaultValue={status} className="rounded-xl border border-[#ded4c2] bg-white px-4 py-2.5 text-sm">
            <option value="all">Semua status</option>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Tayang</option>
            <option value="ARCHIVED">Diarsipkan</option>
          </select>
          <button className="rounded-full bg-[#9b4e3f] px-5 py-2.5 text-sm font-semibold text-white">Filter</button>
        </form>
        <section className="mt-4 overflow-x-auto rounded-2xl border border-[#dfd5c4] bg-white">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-[#f5efe5] text-xs uppercase text-[#756e63]">
              <tr><th className="px-4 py-3">Acara</th><th className="px-4 py-3">Pemilik</th><th className="px-4 py-3">Tema</th><th className="px-4 py-3">Dibuat</th><th className="px-4 py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-[#eee8de]">
              {invitations.map((invitation) => (
                <tr key={invitation.id}>
                  <td className="px-4 py-4"><p className="font-medium">{invitation.title}</p><p className="mt-1 text-xs text-[#827866]">/undangan/{invitation.slug}</p>{invitation.status === "PUBLISHED" && <a className="mt-1 inline-block text-xs text-[#9b4e3f] underline" href={`/undangan/${invitation.slug}`} target="_blank" rel="noreferrer">Buka undangan</a>}</td>
                  <td className="px-4 py-4"><p>{invitation.owner.name}</p><p className="mt-1 text-xs text-[#827866]">{invitation.owner.email}</p></td>
                  <td className="px-4 py-4">{invitation.theme?.name ?? "Tema dihapus"}</td>
                  <td className="px-4 py-4">{invitation.createdAt.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}</td>
                  <td className="px-4 py-4">{label(invitation.status)}</td>
                </tr>
              ))}
              {invitations.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-[#827866]">Belum ada undangan.</td></tr>}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}

export default function InvitationsPage({ searchParams }: PageProps<"/admin/undangan">) {
  return <Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat undangan...</p>}><InvitationsContent searchParams={searchParams} /></Suspense>;
}
