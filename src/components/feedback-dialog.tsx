"use client";

import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

export default function FeedbackDialog({
  title,
  message,
  onClose,
  actionLabel,
  onAction,
}: {
  title: string;
  message: string;
  onClose: () => void;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/45 p-5">
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="feedback-dialog-title"
        aria-describedby="feedback-dialog-message"
        className="w-full max-w-md rounded-3xl border border-[#dfd5c4] bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="feedback-dialog-title" className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">
            {title}
          </h2>
          <Button type="button" onClick={onClose} aria-label="Tutup" className="rounded-full p-1 text-[#756e63] hover:bg-[#f5efe4]">
            <X className="size-5" />
          </Button>
        </div>
        <p id="feedback-dialog-message" className="mt-3 text-sm leading-6 text-[#756e63]">{message}</p>
        <div className="mt-6 flex justify-end gap-2">
          {actionLabel && onAction && (
            <Button type="button" onClick={onAction} className="rounded-full bg-[#9b4e3f] px-5 py-2.5 text-sm font-semibold text-white">
              {actionLabel}
            </Button>
          )}
          <Button type="button" onClick={onClose} className="rounded-full border border-[#d7cbb7] px-5 py-2.5 text-sm font-semibold">
            Tutup
          </Button>
        </div>
      </section>
    </div>
  );
}
