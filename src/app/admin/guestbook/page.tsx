import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import AdminNav from "../admin-nav";
import GuestbookManager from "./guestbook-manager";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

async function GuestbookAdminContent() {
  await connection();
  const admin = await getAdminSession();
  if (!admin) redirect("/admin/login");

  const invitations = await prisma.invitation.findMany({
    where: { deletedAt: null },
    select: { id: true, title: true, slug: true },
    orderBy: { createdAt: "desc" },
  });
  return (
    <>
      <AdminNav />
      <GuestbookManager initialInvitations={invitations} />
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
