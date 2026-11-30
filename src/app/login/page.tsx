import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import LoginForm from "./login-form";
import { getAccountSession } from "@/lib/account-auth";
import { isSmtpConfigured } from "@/lib/email";

async function LoginContent({ searchParams }: { searchParams: Promise<{ error?: string; registered?: string; reset?: string }> }) {
  await connection();
  if (await getAccountSession()) redirect("/akun");
  const { error, registered, reset } = await searchParams;
  return (
    <LoginForm
      emailEnabled={isSmtpConfigured()}
      authMessage={error ? "Login tidak berhasil. Silakan coba lagi." : null}
      notice={
        registered === "success"
          ? "Akun berhasil dibuat. Silakan masuk dengan email dan password."
          : reset === "success"
            ? "Password berhasil diperbarui. Silakan masuk kembali."
            : null
      }
    />
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f8f4ec] px-5 py-10">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-5 inline-block text-sm text-[#756e63] hover:text-[#9b4e3f]">← Kembali ke beranda</Link>
        <Suspense fallback={<p className="rounded-3xl bg-white p-8 text-sm text-[#756e63]">Memuat login...</p>}>
          <LoginContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
