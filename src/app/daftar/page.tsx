import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import RegisterForm from "./register-form";
import { getAccountSession } from "@/lib/account-auth";

async function RegisterContent() {
  await connection();
  if (await getAccountSession()) redirect("/akun");
  return <RegisterForm />;
}

export default function RegisterPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f8f4ec] px-5 py-10">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-5 inline-block text-sm text-[#756e63] hover:text-[#9b4e3f]">← Kembali ke beranda</Link>
        <Suspense fallback={<p className="rounded-3xl bg-white p-8 text-sm text-[#756e63]">Memuat pendaftaran...</p>}>
          <RegisterContent />
        </Suspense>
      </div>
    </main>
  );
}
