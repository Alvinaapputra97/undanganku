"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, Boxes, LayoutDashboard, LogOut, Palette } from "lucide-react";
import SweetAlertNotice from "@/components/sweet-alert-notice";

const items = [
  { href: "/user", label: "Ringkasan", icon: LayoutDashboard },
  { href: "/user/invitations", label: "Undangan", icon: BookOpen },
  { href: "/user/packages", label: "Beli paket", icon: Boxes },
  { href: "/user/demo", label: "Demo tema", icon: Palette },
];

function NavigationLinks({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();
  return (
    <>
      {items.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || (href !== "/user" && pathname.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={mobile
              ? `flex min-w-0 flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-semibold ${active ? "bg-[#f3e8e1] text-[#8b473a]" : "text-[#756e63]"}`
              : `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${active ? "bg-[#f3e8e1] text-[#8b473a]" : "text-[#756e63] hover:bg-[#fbf8f2] hover:text-[#38332e]"}`}
          >
            <Icon aria-hidden="true" className={mobile ? "size-5" : "size-[18px]"} />
            <span className={mobile ? "truncate" : undefined}>{label}</span>
          </Link>
        );
      })}
    </>
  );
}

function LogoutButton() {
  const router = useRouter();
  const [error, setError] = useState("");

  async function logout() {
    setError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Logout gagal. Silakan coba kembali.");
      router.push("/");
      router.refresh();
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : "Logout gagal.");
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => void logout()}
        className="inline-flex items-center gap-2 rounded-full border border-[#dfd5c4] px-4 py-2 text-sm font-semibold text-[#514940] hover:bg-[#fbf8f2]"
      >
        <LogOut aria-hidden="true" className="size-4" />
        Keluar
      </button>
      {error && <SweetAlertNotice message={error} icon="error" />}
    </div>
  );
}

export default function CustomerNavigation({
  userName,
  userEmail,
  children,
}: {
  userName: string;
  userEmail: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#f8f4ec] text-[#38332e]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#e5dccd] bg-white px-5 py-6 lg:flex">
        <Link href="/user" className="flex items-center gap-3 px-2">
          <Image src="/logo-satu-moment.svg" alt="" width={40} height={40} className="size-10 rounded-2xl" />
          <span>
            <span className="block font-[family-name:var(--font-cormorant)] text-2xl font-semibold">Satu Moment</span>
            <span className="block text-xs text-[#827866]">Dashboard pelanggan</span>
          </span>
        </Link>
        <nav aria-label="Navigasi pelanggan" className="mt-10 space-y-1">
          <NavigationLinks />
        </nav>
        <div className="mt-auto rounded-2xl bg-[#fbf8f2] p-4">
          <p className="truncate text-sm font-semibold">{userName}</p>
          <p className="mt-1 truncate text-xs text-[#827866]">{userEmail}</p>
        </div>
      </aside>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between border-b border-[#e5dccd] bg-[#fffdf9]/95 px-4 py-3 backdrop-blur sm:px-7">
          <div className="min-w-0">
            <Link href="/user" className="flex items-center gap-2 lg:hidden">
              <Image src="/logo-satu-moment.svg" alt="" width={28} height={28} className="size-7" />
              <span className="truncate text-sm font-semibold">Satu Moment</span>
            </Link>
            <p className="hidden truncate text-sm font-medium text-[#756e63] lg:block">{userName}</p>
            <p className="max-w-[65vw] truncate text-xs text-[#827866] lg:hidden">{userEmail}</p>
          </div>
          <LogoutButton />
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 pb-28 sm:px-7 sm:py-8 lg:pb-10">{children}</main>
      </div>
      <nav aria-label="Navigasi pelanggan" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[#e5dccd] bg-white/95 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <NavigationLinks mobile />
      </nav>
    </div>
  );
}
