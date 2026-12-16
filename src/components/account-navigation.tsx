import Link from "next/link";

type AccountSection = "dashboard" | "invitations" | "packages" | "demo" | "edit" | "guests";

export default function AccountNavigation({
  current,
  invitationId,
}: {
  current: AccountSection;
  invitationId?: string;
}) {
  const items = [
    { href: "/user", label: "Dashboard", section: "dashboard" as const },
    { href: "/user/invitations", label: "Undangan saya", section: "invitations" as const },
    { href: "/user/packages", label: "Beli paket", section: "packages" as const },
    { href: "/user/demo", label: "Demo tema", section: "demo" as const },
    ...(invitationId ? [
      { href: `/akun/undangan/${encodeURIComponent(invitationId)}`, label: "Edit undangan", section: "edit" as const },
      { href: `/akun/undangan/${encodeURIComponent(invitationId)}/tamu`, label: "Tamu & RSVP", section: "guests" as const },
    ] : []),
  ];

  return (
    <div role="navigation" aria-label="Menu akun pelanggan" className="flex max-w-full items-center gap-1 overflow-x-auto">
      {items.map((item) => {
        const active = item.section === current;
        return (
          <Link
            key={item.section}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-full px-3 py-2 text-xs font-semibold transition sm:px-4 sm:text-sm ${
              active
                ? "bg-[#f3e8e1] text-[#8b473a]"
                : "text-[#756e63] hover:bg-[#fbf8f2] hover:text-[#38332e]"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
