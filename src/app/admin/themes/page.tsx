import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { asc, eq, isNull } from "drizzle-orm";
import AdminNav from "../admin-nav";
import ThemeManager from "./theme-manager";
import { getAdminSession } from "@/lib/admin-auth";
import { getMediaStorageUploadOptions } from "@/lib/integration-settings";
import { db } from "@/lib/db";
import { invitationThemes, themeCategories } from "@/lib/db/schema";

async function ThemeAdminContent() {
  await connection();
  const admin = await getAdminSession();
  if (!admin) redirect("/admin/login");

  const themeRows = await db
    .select({ theme: invitationThemes, category: { name: themeCategories.name } })
    .from(invitationThemes)
    .innerJoin(themeCategories, eq(invitationThemes.categoryId, themeCategories.id))
    .where(isNull(invitationThemes.deletedAt))
    .orderBy(asc(themeCategories.sortOrder), asc(invitationThemes.name));
  const themes = themeRows.map(({ theme, category }) => ({ ...theme, category }));
  const mediaStorageOptions = await getMediaStorageUploadOptions();
  return (
    <>
      <AdminNav />
      <ThemeManager
        themes={themes}
        mediaStorageProvider={mediaStorageOptions.provider}
        vercelBlobUploadMode={mediaStorageOptions.vercelBlobUploadMode}
      />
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
