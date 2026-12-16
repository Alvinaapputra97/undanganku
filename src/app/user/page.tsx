import Link from "next/link";
import { count, and, eq, gt, isNull } from "drizzle-orm";
import { getAccountSession } from "@/lib/account-auth";
import { db } from "@/lib/db";
import { invitations, subscriptions } from "@/lib/db/schema";
import { getCustomerInvitations } from "@/lib/customer-invitations";

export default async function CustomerHomePage() {
  const user = await getAccountSession();
  if (!user) return null;

  const [customerInvitations, [activePackageCount], [publishedCount]] = await Promise.all([
    getCustomerInvitations(user.id),
    db.select({ value: count() }).from(subscriptions).where(and(
      eq(subscriptions.userId, user.id),
      eq(subscriptions.isActive, true),
      gt(subscriptions.endsAt, new Date()),
    )),
    db.select({ value: count() }).from(invitations).where(and(
      eq(invitations.ownerId, user.id),
      eq(invitations.status, "PUBLISHED"),
      isNull(invitations.deletedAt),
    )),
  ]);
  const stats = [
    { label: "Semua undangan", value: customerInvitations.length },
    { label: "Paket aktif", value: activePackageCount?.value ?? 0 },
    { label: "Undangan terbit", value: publishedCount?.value ?? 0 },
  ];

  return (
    <div>
      <section className="overflow-hidden rounded-[2rem] bg-[#47382f] px-6 py-8 text-white sm:px-9 sm:py-10">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#e9c4a4]">Dashboard pelanggan</p>
        <h1 className="mt-2 max-w-2xl font-[family-name:var(--font-cormorant)] text-4xl font-semibold sm:text-5xl">
          Selamat datang, {user.name}
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-white/75">
          Kelola undangan, beli paket untuk acara berikutnya, dan jelajahi tema yang tersedia.
        </p>
        <Link href="/user/packages" className="mt-6 inline-flex rounded-full bg-[#f2d4ba] px-5 py-3 text-sm font-bold text-[#47382f] hover:bg-white">
          Beli paket baru
        </Link>
      </section>

      <section aria-label="Ringkasan akun" className="mt-6 grid gap-4 sm:grid-cols-3">
        {stats.map((stat) => (
          <article key={stat.label} className="rounded-3xl border border-[#e5dccd] bg-white p-5">
            <p className="text-sm text-[#756e63]">{stat.label}</p>
            <p className="mt-2 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">{stat.value}</p>
          </article>
        ))}
      </section>

      <section className="mt-8 rounded-3xl border border-[#e5dccd] bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9b4e3f]">Aktivitas terbaru</p>
            <h2 className="mt-1 font-[family-name:var(--font-cormorant)] text-3xl font-semibold">Undangan saya</h2>
          </div>
          <Link href="/user/invitations" className="text-sm font-semibold text-[#9b4e3f] hover:underline">Lihat semua</Link>
        </div>
        {customerInvitations.length ? (
          <div className="mt-4 divide-y divide-[#eee8de]">
            {customerInvitations.slice(0, 4).map((invitation) => (
              <div key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{invitation.title}</p>
                  <p className="mt-1 text-xs text-[#827866]">{invitation.planName} · {invitation.statusLabel}</p>
                </div>
                <Link href={`/user/invitations/${encodeURIComponent(invitation.id)}/edit`} className="rounded-full border border-[#d7cbb7] px-4 py-2 text-sm font-semibold hover:bg-[#fbf8f2]">
                  Edit
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-5 rounded-2xl bg-[#fbf8f2] p-5">
            <p className="font-semibold">Belum ada undangan.</p>
            <p className="mt-1 text-sm text-[#756e63]">Pilih paket untuk membuat undangan pertamamu.</p>
            <Link href="/user/packages" className="mt-4 inline-flex rounded-full bg-[#9b4e3f] px-4 py-2.5 text-sm font-semibold text-white">
              Lihat paket
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
