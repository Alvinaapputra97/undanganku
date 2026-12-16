"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import SweetAlertNotice from "@/components/sweet-alert-notice";

export default function AdminNav() {
  const router = useRouter();
  const pathname = usePathname();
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

  const groups = [
    {
      label: "Utama",
      links: [{ href: "/admin", label: "Ringkasan", exact: true }],
    },
    {
      label: "Pelanggan",
      links: [
        { href: "/admin/pelanggan", label: "Pelanggan" },
        { href: "/admin/pengguna", label: "Pengguna" },
        { href: "/admin/langganan", label: "Langganan" },
      ],
    },
    {
      label: "Transaksi",
      links: [
        { href: "/admin/pembayaran", label: "Pembayaran" },
        { href: "/admin/plans", label: "Plan & harga" },
      ],
    },
    {
      label: "Konten",
      links: [
        { href: "/admin/undangan", label: "Undangan" },
        { href: "/admin/themes", label: "Master tema" },
        { href: "/admin/guestbook", label: "Buku tamu" },
      ],
    },
    {
      label: "Sistem",
      links: [
        { href: "/admin/pesan", label: "Pesan masuk" },
        { href: "/admin/audit-trail", label: "Audit trail" },
        { href: "/admin/keamanan", label: "Keamanan akun" },
        { href: "/admin/pengaturan", label: "Pengaturan" },
      ],
    },
  ];

  return (
    <aside className="sticky top-0 z-50 border-b border-[#dfd5c4] bg-white/95 px-4 py-3 backdrop-blur md:fixed md:inset-y-0 md:left-0 md:flex md:w-64 md:flex-col md:border-b-0 md:border-r md:px-4 md:py-6">
      <Link href="/admin" className="inline-flex items-center gap-2 font-[family-name:var(--font-cormorant)] text-2xl font-semibold">
        <Image src="/logo-satu-moment.svg" alt="" width={36} height={36} className="size-9 rounded-lg" />
        <span>Admin · Satu Moment</span>
      </Link>
      <nav aria-label="Menu admin" className="mt-3 flex gap-3 overflow-x-auto pb-1 text-sm md:mt-8 md:flex-1 md:flex-col md:gap-4 md:overflow-y-auto md:pb-0">
        {groups.map((group) => (
          <div key={group.label} className="flex shrink-0 items-center gap-1 md:block">
            <p className="mb-1 hidden px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#a09585] md:block">
              {group.label}
            </p>
            <div className="flex gap-1 md:flex-col">
              {group.links.map((link) => {
                const active = "exact" in link && link.exact
                  ? pathname === link.href
                  : pathname === link.href || pathname.startsWith(`${link.href}/`);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={`shrink-0 rounded-lg px-3 py-2 transition ${active ? "bg-[#f5efe5] font-semibold text-[#9b4e3f]" : "text-[#514940] hover:bg-[#faf7f1] hover:text-[#9b4e3f]"}`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="mt-3 flex items-center justify-between gap-2 md:mt-6 md:block">
        <Button type="button" onClick={logout} className="rounded-full border border-[#d7cbb7] px-4 py-2 hover:border-[#9b4e3f]">
          Keluar
        </Button>
        {error && <SweetAlertNotice message={error} icon="error" />}
      </div>
    </aside>
  );
}
