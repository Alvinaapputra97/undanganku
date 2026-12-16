import Link from "next/link";
import { getAccountSession } from "@/lib/account-auth";
import { getCustomerInvitations } from "@/lib/customer-invitations";
import InvitationActions from "./invitation-actions";

const statusStyles = {
  draft: "bg-[#f4efe5] text-[#755c35]",
  aktif: "bg-[#eaf3e7] text-[#436541]",
  kedaluwarsa: "bg-[#f7e9e5] text-[#8b473a]",
};

const statusLabels = {
  draft: "Draft",
  aktif: "Aktif",
  kedaluwarsa: "Kedaluwarsa",
};

export default async function CustomerInvitationsPage() {
  const user = await getAccountSession();
  if (!user) return null;
  const invitations = await getCustomerInvitations(user.id);

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9b4e3f]">Koleksi undangan</p>
          <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">My Invitations</h1>
          <p className="mt-2 text-sm text-[#756e63]">Semua undangan dari paket yang pernah dibeli.</p>
        </div>
        <Link href="/user/packages" className="rounded-full bg-[#9b4e3f] px-5 py-3 text-sm font-semibold text-white hover:bg-[#824033]">
          Beli paket baru
        </Link>
      </header>

      {invitations.length ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {invitations.map((invitation) => (
            <article key={invitation.id} className="rounded-3xl border border-[#e5dccd] bg-white p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-[0.13em] text-[#9b4e3f]">{invitation.planName}</p>
                  <h2 className="mt-1 truncate font-[family-name:var(--font-cormorant)] text-3xl font-semibold">{invitation.title}</h2>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${statusStyles[invitation.statusLabel]}`}>
                  {statusLabels[invitation.statusLabel]}
                </span>
              </div>
              <p className="mt-3 text-xs text-[#827866]">
                Dibuat {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(invitation.createdAt)}
              </p>
              <div className="mt-5 border-t border-[#eee8de] pt-4">
                <InvitationActions
                  invitationId={invitation.id}
                  slug={invitation.slug}
                  isPublished={invitation.isPublished}
                  canEdit={invitation.canEdit}
                />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="mt-6 rounded-3xl border border-dashed border-[#d7cbb7] bg-white p-8 text-center sm:p-12">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#f3e8e1] text-[#9b4e3f]">
            <span aria-hidden="true" className="font-[family-name:var(--font-cormorant)] text-3xl">♡</span>
          </span>
          <h2 className="mt-4 font-[family-name:var(--font-cormorant)] text-3xl font-semibold">Belum ada undangan</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#756e63]">
            Setelah membeli paket, undangan baru akan muncul di sini dan siap kamu lengkapi.
          </p>
          <Link href="/user/packages" className="mt-5 inline-flex rounded-full bg-[#9b4e3f] px-5 py-3 text-sm font-semibold text-white hover:bg-[#824033]">
            Pilih paket
          </Link>
        </section>
      )}
    </div>
  );
}
