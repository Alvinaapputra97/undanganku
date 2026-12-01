import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { desc, isNull } from "drizzle-orm";
import AdminNav from "../admin-nav";
import GuestbookManager from "./guestbook-manager";
import { getAdminSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { invitations } from "@/lib/db/schema";

async function GuestbookAdminContent() {
  await connection();
  const admin = await getAdminSession();
  if (!admin) redirect("/admin/login");

  const invitationRows = await db.query.invitations.findMany({
    where: isNull(invitations.deletedAt),
    columns: { id: true, title: true, slug: true },
    with: { owner: { columns: { name: true, email: true } } },
    orderBy: [desc(invitations.createdAt)],
  });
  return (
    <>
      <AdminNav />
      <GuestbookManager initialInvitations={invitationRows} />
    </>
  );
}

export default function AdminGuestbookPage() {
  return (
    <main className="min-h-screen bg-[#f8f4ec]">
      <Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat buku tamu...</p>}>
        <GuestbookAdminContent />
      </Suspense>
    </main>
  );
}
