"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { sessionFetch } from "@/lib/session-fetch";

export default function PaymentActions({ paymentId }: { paymentId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function cancelPayment() {
    if (!window.confirm("Batalkan pesanan ini di DOKU? Tautan pembayaran tidak akan bisa digunakan lagi.")) return;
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
      router.refresh();
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : "Pembayaran gagal dibatalkan.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        disabled={pending}
        onClick={() => void cancelPayment()}
        className="rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
      >
        {pending ? "Membatalkan..." : "Batalkan"}
      </Button>
      {error && <p role="alert" className="max-w-52 text-xs text-red-700">{error}</p>}
    </div>
  );
}
