"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Pencil } from "lucide-react";
import SweetAlertNotice from "@/components/sweet-alert-notice";

export default function InvitationActions({
  invitationId,
  slug,
  isPublished,
  canEdit,
}: {
  invitationId: string;
  slug: string;
  isPublished: boolean;
  canEdit: boolean;
}) {
  const [message, setMessage] = useState("");
  const editHref = `/user/invitations/${encodeURIComponent(invitationId)}/edit`;
  const viewHref = isPublished
    ? `/undangan/${encodeURIComponent(slug)}`
    : canEdit ? `/akun/undangan/${encodeURIComponent(invitationId)}#preview-actions` : "/user/packages";

  async function shareInvitation() {
    if (!isPublished) {
      setMessage("Terbitkan undangan terlebih dahulu agar tautannya dapat dibagikan.");
      return;
    }
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${viewHref}`);
      setMessage("Tautan undangan berhasil disalin.");
    } catch {
      setMessage("Tautan tidak dapat disalin. Buka undangan lalu salin alamatnya dari browser.");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {canEdit ? (
          <Link href={editHref} className="inline-flex items-center gap-1.5 rounded-full bg-[#9b4e3f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#824033]">
            <Pencil aria-hidden="true" className="size-3.5" /> Edit
          </Link>
        ) : (
          <button type="button" disabled title="Paket undangan ini sudah kedaluwarsa" className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-full bg-[#e7e0d6] px-4 py-2 text-xs font-semibold text-[#827866]">
            <Pencil aria-hidden="true" className="size-3.5" /> Edit
          </button>
        )}
        <Link
          href={viewHref}
          target={isPublished ? "_blank" : undefined}
          rel={isPublished ? "noopener noreferrer" : undefined}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#d7cbb7] px-4 py-2 text-xs font-semibold hover:bg-[#fbf8f2]"
        >
          <ExternalLink aria-hidden="true" className="size-3.5" /> Lihat
        </Link>
        {canEdit ? (
          <Link href={`/akun/undangan/${encodeURIComponent(invitationId)}/tamu`} className="inline-flex items-center gap-1.5 rounded-full border border-[#d7cbb7] px-4 py-2 text-xs font-semibold hover:bg-[#fbf8f2]">
            Kelola tamu
          </Link>
        ) : (
          <button type="button" disabled title="Paket undangan ini sudah kedaluwarsa" className="cursor-not-allowed rounded-full border border-[#e5dccd] px-4 py-2 text-xs font-semibold text-[#827866]">
            Kelola tamu
          </button>
        )}
        <button type="button" onClick={() => void shareInvitation()} className="inline-flex items-center gap-1.5 rounded-full border border-[#d7cbb7] px-4 py-2 text-xs font-semibold hover:bg-[#fbf8f2]">
          {message === "Tautan undangan berhasil disalin." ? <Check aria-hidden="true" className="size-3.5" /> : <Copy aria-hidden="true" className="size-3.5" />}
          Bagikan
        </button>
      </div>
      {message && <SweetAlertNotice
        message={message}
        icon={message.includes("tidak dapat") ? "error" : "success"}
      />}
    </div>
  );
}
