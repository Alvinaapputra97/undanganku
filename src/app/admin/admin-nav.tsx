"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function AdminNav() {
  const router = useRouter();
  const [error, setError] = useState("");

  async function logout() {
    setError("");
    try {
      const response = await fetch("/api/admin/logout", { method: "POST" });
      if (!response.ok) throw new Error("Logout gagal. Silakan coba kembali.");
      router.push("/admin/login");
      router.refresh();
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : "Logout gagal.");
    }
  }

  return (
    <nav className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-4 border-b border-[#dfd5c4] bg-white/95 px-5 py-4 backdrop-blur">
      <Link href="/admin" className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">
        Admin · Nusantara Wedding
      </Link>
      <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 text-sm">
        <Link href="/admin" className="hover:text-[#9b4e3f]">Ringkasan</Link>
        <Link href="/admin/pelanggan" className="hover:text-[#9b4e3f]">Pelanggan</Link>
        <Link href="/admin/langganan" className="hover:text-[#9b4e3f]">Langganan</Link>
        <Link href="/admin/pembayaran" className="hover:text-[#9b4e3f]">Pembayaran</Link>
        <Link href="/admin/undangan" className="hover:text-[#9b4e3f]">Undangan</Link>
        <Link href="/admin/themes" className="hover:text-[#9b4e3f]">Master tema</Link>
        <Link href="/admin/plans" className="hover:text-[#9b4e3f]">Plan &amp; harga</Link>
        <Link href="/admin/guestbook" className="hover:text-[#9b4e3f]">Buku tamu</Link>
        <Link href="/admin/pengaturan" className="hover:text-[#9b4e3f]">Pengaturan</Link>
        <Button type="button" onClick={logout} className="rounded-full border border-[#d7cbb7] px-4 py-2 hover:border-[#9b4e3f]">
          Keluar
        </Button>
      </div>
      {error && <p role="alert" className="w-full text-right text-xs text-red-700">{error}</p>}
    </nav>
  );
}
