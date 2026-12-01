import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import AdminLoginForm from "./admin-login-form";
import { getAdminSession } from "@/lib/admin-auth";

async function AdminLoginContent() {
  await connection();
  if (await getAdminSession()) redirect("/admin");

  return <AdminLoginForm />;
}

export default function AdminLoginPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f8f4ec] px-5 py-10">
      <Suspense fallback={<p className="text-sm text-[#756e63]">Memuat login admin...</p>}>
        <AdminLoginContent />
      </Suspense>
    </main>
  );
}
