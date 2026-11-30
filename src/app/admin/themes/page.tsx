import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import AdminNav from "../admin-nav";
import ThemeManager from "./theme-manager";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

async function ThemeAdminContent() {
  await connection();
  const admin = await getAdminSession();
  if (!admin) redirect("/admin/login");

  const themes = await prisma.invitationTheme.findMany({
    where: { deletedAt: null },
    include: { category: { select: { name: true } } },
    orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
  });
  return (
    <>
      <AdminNav />
      <ThemeManager themes={themes} />
    </>
  );
}

export default function AdminThemesPage() {
  return (
    <main className="min-h-screen bg-[#f8f4ec]">
      <Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat panel tema...</p>}>
        <ThemeAdminContent />
      </Suspense>
    </main>
  );
}
