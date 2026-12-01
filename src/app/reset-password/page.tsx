import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import ResetPasswordForm from "./reset-password-form";

type SearchParams = { email?: string | string[]; token?: string | string[] };

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function ResetPasswordContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await connection();
  const params = await searchParams;
  const email = firstParam(params.email) ?? "";
  const token = firstParam(params.token) ?? "";
  if (!email || !token) {
    return (
      <div className="w-full max-w-md">
        <Link href="/login" className="mb-5 inline-block text-sm text-[#756e63] hover:text-[#9b4e3f]">← Kembali ke login</Link>
        <section className="w-full rounded-3xl border border-[#dfd5c4] bg-white p-8 shadow-xl shadow-[#2d261f]/5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Bantuan akun</p>
          <h1 className="mt-2 font-[family-name:var(--font-cormorant)] text-3xl font-semibold">Tautan reset tidak lengkap</h1>
          <p className="mt-3 text-sm leading-6 text-[#756e63]">Minta tautan reset baru dari halaman lupa password.</p>
          <Link href="/lupa-password" className="mt-5 block h-12 w-full rounded-xl bg-[#a00058] px-5 text-center text-sm font-semibold leading-[48px] text-white shadow-sm transition hover:bg-[#88004a]">Minta tautan baru</Link>
        </section>
      </div>
    );
  }
  return <ResetPasswordForm email={email} token={token} />;
}

export default function ResetPasswordPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f8f4ec] px-5 py-10">
      <Suspense fallback={<p className="rounded-3xl bg-white p-8 text-sm text-[#756e63]">Memuat formulir reset...</p>}>
        <ResetPasswordContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
