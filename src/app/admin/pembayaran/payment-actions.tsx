"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import AdminDeleteButton from "../admin-delete-button";
import { sessionFetch } from "@/lib/session-fetch";
import { confirmAction, showToast } from "@/lib/sweet-alert";
import SweetAlertNotice from "@/components/sweet-alert-notice";

export default function PaymentActions({
  paymentId,
  canCancel,
}: {
  paymentId: string;
  canCancel: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function cancelPayment() {
    if (!(await confirmAction({
      title: "Batalkan pesanan di DOKU?",
      text: "Tautan pembayaran tidak akan bisa digunakan lagi.",
      confirmButtonText: "Batalkan pesanan",
    }))) return;
    setPending(true);
    setError("");
    try {
      const response = await sessionFetch(`/api/admin/payments/${encodeURIComponent(paymentId)}/cancel`, {
        method: "POST",
      });
      let result: { error?: unknown } = {};
      try {
        result = await response.json() as { error?: unknown };
      } catch {
        result = {};
      }
      if (!response.ok) {
        throw new Error(typeof result.error === "string" ? result.error : "Pembayaran gagal dibatalkan.");
      }
      void showToast("Pesanan pembayaran berhasil dibatalkan.", "success");
      router.refresh();
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : "Pembayaran gagal dibatalkan.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      {canCancel && (
        <Button
          type="button"
          disabled={pending}
          onClick={() => void cancelPayment()}
          className="rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
        >
          {pending ? "Membatalkan..." : "Batalkan di DOKU"}
        </Button>
      )}
      <AdminDeleteButton
        endpoint={`/api/admin/records/payment/${encodeURIComponent(paymentId)}`}
        title="Hapus transaksi secara permanen?"
        text="Data transaksi akan dihapus dari aplikasi. Ini tidak membatalkan atau mengembalikan dana di penyedia pembayaran."
        successMessage="Transaksi berhasil dihapus."
      />
      {error && <SweetAlertNotice message={error} icon="error" />}
    </div>
  );
}
