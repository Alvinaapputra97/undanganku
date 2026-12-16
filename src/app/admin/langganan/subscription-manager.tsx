"use client";

import { sessionFetch } from "@/lib/session-fetch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useState, type FormEvent } from "react";
import { formatDate } from "@/lib/date-format";
import { useRouter } from "next/navigation";
import SweetAlertNotice from "@/components/sweet-alert-notice";
import AdminDeleteButton from "../admin-delete-button";

type CustomerOption = { id: string; name: string; email: string };
type PlanOption = { id: string; name: string; guestLimit: number; interval: string; isActive: boolean };
type SubscriptionRow = {
  id: string;
  userId: string;
  planId: string;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  user: { name: string; email: string };
  plan: { name: string; guestLimit: number; interval: string };
  payments: { id: string }[];
};

function localDateTime(value: string) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function defaultDates() {
  const start = new Date();
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);
  return { start: localDateTime(start.toISOString()), end: localDateTime(end.toISOString()) };
}

async function errorMessage(response: Response, fallback: string) {
  const body = await response.text();
  if (!body) return fallback;
  try {
    return (JSON.parse(body) as { error?: string }).error ?? fallback;
  } catch {
    return fallback;
  }
}

function toPayload(form: HTMLFormElement) {
  const data = new FormData(form);
  const startsAt = new Date(String(data.get("startsAt")));
  const endsAt = new Date(String(data.get("endsAt")));
  return {
    planId: String(data.get("planId")),
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    isActive: data.get("isActive") === "on",
    ...(data.has("userId") ? { userId: String(data.get("userId")) } : {}),
  };
}

export default function SubscriptionManager({
  subscriptions,
  customers,
  plans,
}: {
  subscriptions: SubscriptionRow[];
  customers: CustomerOption[];
  plans: PlanOption[];
}) {
  const router = useRouter();
  const dates = defaultDates();
  const [pendingId, setPendingId] = useState("");
  const [pendingCreate, setPendingCreate] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const activePlans = plans.filter((plan) => plan.isActive);
  const fieldClass = "w-full rounded-xl border border-[#ded4c2] bg-white px-3 py-2.5 text-sm";

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPendingCreate(true);
    setError("");
    setNotice("");
    try {
      const response = await sessionFetch("/api/admin/subscriptions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(toPayload(form)),
      });
      if (!response.ok) throw new Error(await errorMessage(response, "Langganan gagal dibuat."));
      form.reset();
      setNotice("Langganan berhasil ditambahkan tanpa membuat transaksi pembayaran.");
      router.refresh();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Langganan gagal dibuat.");
    } finally {
      setPendingCreate(false);
    }
  }

  async function update(event: FormEvent<HTMLFormElement>, subscriptionId: string) {
    event.preventDefault();
    setPendingId(subscriptionId);
    setError("");
    setNotice("");
    try {
      const response = await sessionFetch(`/api/admin/subscriptions/${subscriptionId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(toPayload(event.currentTarget)),
      });
      if (!response.ok) throw new Error(await errorMessage(response, "Langganan gagal diperbarui."));
      setNotice("Langganan berhasil diperbarui.");
      router.refresh();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Langganan gagal diperbarui.");
    } finally {
      setPendingId("");
    }
  }

  return (
    <div>
      {error && <SweetAlertNotice message={error} icon="error" />}
      {notice && <SweetAlertNotice message={notice} icon="success" />}
      <form onSubmit={create} className="mt-5 rounded-2xl border border-[#dfd5c4] bg-white p-4">
        <h2 className="font-semibold">Tambahkan langganan manual</h2>
        <p className="mt-1 text-xs text-[#827866]">Menghapus langganan juga menghapus semua riwayat transaksinya secara permanen.</p>
        <div className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <NativeSelect name="userId" required className={fieldClass} defaultValue="">
            <option value="" disabled>Pilih pelanggan</option>
            {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name} · {customer.email}</option>)}
          </NativeSelect>
          <NativeSelect name="planId" required className={fieldClass} defaultValue="">
            <option value="" disabled>Pilih paket</option>
            {activePlans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name} · {plan.guestLimit} tamu</option>)}
          </NativeSelect>
          <label className="text-xs text-[#756e63]">Mulai<Input name="startsAt" type="datetime-local" required defaultValue={dates.start} className={`${fieldClass} mt-1`} /></label>
          <label className="text-xs text-[#756e63]">Berakhir<Input name="endsAt" type="datetime-local" required defaultValue={dates.end} className={`${fieldClass} mt-1`} /></label>
          <label className="flex items-center gap-2 text-sm"><Input name="isActive" type="checkbox" defaultChecked />Aktifkan sekarang</label>
        </div>
        <Button disabled={pendingCreate || customers.length === 0 || activePlans.length === 0} className="mt-3 rounded-full bg-[#9b4e3f] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
          {pendingCreate ? "Menyimpan..." : "Tambahkan langganan"}
        </Button>
        {(customers.length === 0 || activePlans.length === 0) && <p className="mt-2 text-xs text-[#8b6723]">Tambahkan pelanggan dan aktifkan paket terlebih dahulu.</p>}
      </form>

      <section className="mt-4 overflow-x-auto rounded-2xl border border-[#dfd5c4] bg-white">
        <table className="w-full min-w-[1050px] text-left text-sm">
          <thead className="bg-[#f5efe5] text-xs uppercase text-[#756e63]">
            <tr><th className="px-4 py-3">Pelanggan</th><th className="px-4 py-3">Paket</th><th className="px-4 py-3">Mulai</th><th className="px-4 py-3">Berakhir</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Aksi</th></tr>
          </thead>
          <tbody className="divide-y divide-[#eee8de]">
            {subscriptions.map((subscription) => {
              const isActive = subscription.isActive && new Date(subscription.endsAt) > new Date();
              const isExpired = new Date(subscription.endsAt) <= new Date();
              const isPending = !isActive && subscription.payments.length > 0;
              return (
                <tr key={subscription.id} className="align-top">
                  <td className="px-4 py-4"><p className="font-medium">{subscription.user.name}</p><p className="mt-1 text-xs text-[#827866]">{subscription.user.email}</p></td>
                  <td className="px-4 py-4">{subscription.plan.name}<p className="mt-1 text-xs text-[#827866]">{subscription.plan.guestLimit} tamu · {subscription.plan.interval === "YEAR" ? "12 bulan" : "1 bulan"}</p></td>
                  <td className="px-4 py-4">{formatDate(subscription.startsAt)}</td>
                  <td className="px-4 py-4">{formatDate(subscription.endsAt)}</td>
                  <td className="px-4 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${isActive ? "bg-[#e2ecdf] text-[#46613d]" : isPending ? "bg-[#fff3d3] text-[#8b6723]" : "bg-[#eee8de] text-[#756e63]"}`}>{isActive ? "Aktif" : isPending ? "Menunggu pembayaran" : isExpired ? "Kedaluwarsa" : "Nonaktif"}</span></td>
                  <td className="px-4 py-4">
                    <div className="space-y-3">
                      <details>
                        <summary className="cursor-pointer text-xs font-semibold text-[#9b4e3f]">Edit / nonaktifkan</summary>
                        <form onSubmit={(event) => void update(event, subscription.id)} className="mt-3 grid min-w-64 gap-2">
                          <NativeSelect name="planId" required defaultValue={subscription.planId} className={fieldClass}>
                            {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}{plan.isActive ? "" : " (nonaktif)"}</option>)}
                          </NativeSelect>
                          <label className="text-xs text-[#756e63]">Mulai<Input name="startsAt" type="datetime-local" required defaultValue={localDateTime(subscription.startsAt)} className={`${fieldClass} mt-1`} /></label>
                          <label className="text-xs text-[#756e63]">Berakhir<Input name="endsAt" type="datetime-local" required defaultValue={localDateTime(subscription.endsAt)} className={`${fieldClass} mt-1`} /></label>
                          <label className="flex items-center gap-2 text-xs"><Input name="isActive" type="checkbox" defaultChecked={subscription.isActive} />Aktif</label>
                          <Button disabled={pendingId === subscription.id} className="rounded-full border border-[#d7cbb7] px-3 py-1.5 text-xs font-semibold disabled:opacity-60">{pendingId === subscription.id ? "Menyimpan..." : "Simpan"}</Button>
                        </form>
                      </details>
                      <AdminDeleteButton
                        endpoint={`/api/admin/records/subscription/${encodeURIComponent(subscription.id)}`}
                        title={`Hapus langganan ${subscription.user.email}?`}
                        text="Langganan dan semua transaksi yang terhubung akan dihapus permanen. Ini tidak membatalkan atau mengembalikan dana di penyedia pembayaran."
                        successMessage="Langganan dan transaksi terkait berhasil dihapus."
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
            {subscriptions.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-[#827866]">Belum ada data langganan.</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  );
}
