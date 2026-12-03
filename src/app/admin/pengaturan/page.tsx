import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import AdminNav from "../admin-nav";
import IntegrationSettingsForm from "./integration-settings-form";
import { getAdminSession } from "@/lib/admin-auth";
import { getIntegrationSettingsSummary } from "@/lib/integration-settings";

async function IntegrationSettingsContent() {
  await connection();
  if (!(await getAdminSession())) redirect("/admin/login");

  const settings = await getIntegrationSettingsSummary();
  return (
    <>
      <AdminNav />
      <main className="mx-auto max-w-5xl px-5 py-8">
        <header className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Master pengaturan</p>
          <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Pengaturan integrasi</h1>
          <p className="mt-2 text-sm text-[#756e63]">
            Atur email OTP, pembayaran Midtrans, asisten AI, dan penyimpanan media.
          </p>
        </header>
        <IntegrationSettingsForm initialSettings={settings} />
      </main>
    </>
  );
}

export default function IntegrationSettingsPage() {
  return (
    <main className="min-h-screen bg-[#f8f4ec]">
      <Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat pengaturan...</p>}>
        <IntegrationSettingsContent />
      </Suspense>
    </main>
  );
}
