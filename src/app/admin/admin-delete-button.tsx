"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { confirmAction, showToast } from "@/lib/sweet-alert";
import { sessionFetch } from "@/lib/session-fetch";

export default function AdminDeleteButton({
  endpoint,
  title,
  text,
  successMessage,
  buttonText = "Hapus permanen",
  onDeleted,
}: {
  endpoint: string;
  title: string;
  text: string;
  successMessage: string;
  buttonText?: string;
  onDeleted?: () => void | Promise<void>;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function remove() {
    if (!(await confirmAction({
      title,
      text,
      confirmButtonText: buttonText,
    }))) return;

    setPending(true);
    try {
      const response = await sessionFetch(endpoint, { method: "DELETE" });
      let result: { error?: unknown } = {};
      try {
        result = await response.json() as { error?: unknown };
      } catch {
        result = {};
      }
      if (!response.ok) {
        throw new Error(typeof result.error === "string" ? result.error : "Data gagal dihapus.");
      }
      void showToast(successMessage, "success");
      await onDeleted?.();
      router.refresh();
    } catch (error) {
      void showToast(error instanceof Error ? error.message : "Data gagal dihapus.", "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      disabled={pending}
      onClick={() => void remove()}
      className="rounded-full border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
    >
      {pending ? "Menghapus..." : buttonText}
    </Button>
  );
}
