import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import AdminNav from "../admin-nav";
import { getAdminSession } from "@/lib/admin-auth";
import AdminPasswordForm from "./password-form";

async function AdminSecurityContent() {
  await connection();
  const admin = await getAdminSession();
  if (!admin) redirect("/admin/login");

  return (
    <div className="min-h-screen bg-[#f8f4ec]">
      <AdminNav />
      <main className="mx-auto max-w-3xl px-5 py-8">
        <header className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Keamanan akun</p>
          <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Ganti password admin</h1>
          <p className="mt-2 text-sm text-[#756e63]">
            Konfirmasi password saat ini untuk mengganti password akun admin. Sesi admin lain akan dicabut.
          </p>
        </header>
        <AdminPasswordForm />
      </main>
    </div>
  );
}

export default function AdminSecurityPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat keamanan akun...</p>}>
      <AdminSecurityContent />
    </Suspense>
  );
}
