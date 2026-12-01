import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getAccountSession, hasActiveAccountSubscription, hasExpiredAccountSubscription } from "@/lib/account-auth";

async function ExpiredSubscriptionContent() {
  await connection();
  const user = await getAccountSession();
  if (!user) redirect("/login");
  if (await hasActiveAccountSubscription(user.id)) redirect("/akun");
  if (!(await hasExpiredAccountSubscription(user.id))) redirect("/akun");

  return (
    <main className="grid min-h-screen place-items-center bg-[#f8f4ec] px-5 py-10">
      <section className="w-full max-w-xl rounded-3xl border border-[#ead9b5] bg-white p-7 text-center shadow-sm">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9b4e3f]">Masa aktif berakhir</p>
        <h1 className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Perpanjang untuk melanjutkan</h1>
        <p className="mt-3 text-sm leading-6 text-[#756e63]">
          Akses pengaturan undangan dan fitur pelanggan dikunci karena masa langganan berakhir. Undangan yang telah diterbitkan tetap dapat diakses tamu.
        </p>
        <Link href="/tentang-kami#paket" className="mt-6 inline-flex rounded-full bg-[#9b4e3f] px-6 py-3 text-sm font-semibold text-white">
          Lihat paket perpanjangan
        </Link>
      </section>
    </main>
  );
}

export default function ExpiredSubscriptionPage() {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#f8f4ec] text-sm text-[#756e63]">Memeriksa masa langganan...</main>}>
      <ExpiredSubscriptionContent />
    </Suspense>
  );
}
