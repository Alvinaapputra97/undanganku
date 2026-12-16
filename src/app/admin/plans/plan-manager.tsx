"use client";

import { sessionFetch } from "@/lib/session-fetch";
import { Button } from "@/components/ui/button";
import FeedbackDialog from "@/components/feedback-dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { confirmAction } from "@/lib/sweet-alert";

type Plan = {
  id: string;
  name: string;
  guestLimit: number;
  invitationLimit: number | null;
  interval: string;
  designType: "ORIGINAL" | "PREMIUM";
  price: number;
  currency: string;
  isActive: boolean;
  description: string | null;
  discountType: string | null;
  discountValue: number | null;
  discountStartsAt: Date | string | null;
  discountEndsAt: Date | string | null;
};

type PlanDraft = {
  price: string;
  invitationLimit: string;
  designType: "ORIGINAL" | "PREMIUM";
  isActive: boolean;
  discountType: "" | "PERCENT" | "FIXED";
  discountValue: string;
  discountStartsAt: string;
  discountEndsAt: string;
};

function localDateTime(value: Date | string | null) {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function formatIdrInput(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits ? new Intl.NumberFormat("id-ID").format(Number(digits)) : "";
}

function parseIdrInput(value: FormDataEntryValue | string) {
  const digits = String(value).replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

function toDraft(plan: Plan): PlanDraft {
  return {
    price: String(plan.price),
    invitationLimit: plan.invitationLimit === null ? "" : String(plan.invitationLimit),
    designType: plan.designType,
    isActive: plan.isActive,
    discountType: plan.discountType === "PERCENT" || plan.discountType === "FIXED" ? plan.discountType : "",
    discountValue: plan.discountValue === null ? "" : String(plan.discountValue),
    discountStartsAt: localDateTime(plan.discountStartsAt),
    discountEndsAt: localDateTime(plan.discountEndsAt),
  };
}

export default function PlanManager({ plans }: { plans: Plan[] }) {
  const router = useRouter();
  const [createPending, setCreatePending] = useState(false);
  const [newPrice, setNewPrice] = useState("0");
  const [drafts, setDrafts] = useState(
    Object.fromEntries(plans.map((plan) => [plan.id, toDraft(plan)])),
  );
  const [dialog, setDialog] = useState<{ title: string; message: string } | null>(null);
  const [savingId, setSavingId] = useState("");
  const [deactivatingId, setDeactivatingId] = useState("");
  const [deletingId, setDeletingId] = useState("");

  async function createPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDialog(null);
    setCreatePending(true);
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      const response = await sessionFetch("/api/admin/plans", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          description: formData.get("description"),
          guestLimit: Number(formData.get("guestLimit")),
          interval: formData.get("interval"),
          invitationLimit: String(formData.get("invitationLimit") ?? "").trim()
            ? Number(formData.get("invitationLimit"))
            : null,
          designType: formData.get("designType"),
          price: parseIdrInput(formData.get("price") ?? ""),
          isActive: formData.get("isActive") === "on",
        }),
      });
      const body = await response.text();
      let result: { error?: string } = {};
      if (body) {
        try {
          result = JSON.parse(body) as { error?: string };
        } catch {
          result = {};
        }
      }
      if (!response.ok) throw new Error(result.error ?? `Paket gagal dibuat (HTTP ${response.status}).`);
      setDialog({ title: "Paket berhasil dibuat", message: "Paket baru berhasil dibuat." });
      form.reset();
      setNewPrice("0");
      router.refresh();
    } catch (createPlanError) {
      setDialog({
        title: "Paket gagal dibuat",
        message: createPlanError instanceof Error ? createPlanError.message : "Paket gagal dibuat.",
      });
    } finally {
      setCreatePending(false);
    }
  }

  async function deletePlan(plan: Plan) {
    if (!(await confirmAction({
      title: `Hapus paket ${plan.name} secara permanen?`,
      text: "Paket, langganan, dan transaksi lokal yang terhubung akan dihapus permanen. Ini tidak membatalkan atau mengembalikan dana di penyedia pembayaran.",
      confirmButtonText: "Hapus paket",
    }))) return;
    setDialog(null);
    setDeletingId(plan.id);
    try {
      const response = await sessionFetch(`/api/admin/plans/${plan.id}`, { method: "DELETE" });
      const body = await response.text();
      const result = body ? JSON.parse(body) as { error?: string } : {};
      if (!response.ok) throw new Error(result.error ?? "Paket gagal dihapus.");
      setDialog({ title: "Paket dihapus", message: `${plan.name} dan data langganan terkait berhasil dihapus.` });
      router.refresh();
    } catch (deleteError) {
      setDialog({
        title: "Paket gagal dihapus",
        message: deleteError instanceof Error ? deleteError.message : "Paket gagal dihapus.",
      });
    } finally {
      setDeletingId("");
    }
  }

  async function savePlan(plan: Plan) {
    setDialog(null);
    const draft = drafts[plan.id];
    if (draft.discountType === "PERCENT" && Number(draft.discountValue) > 99) {
      setDialog({
        title: "Periksa nilai diskon",
        message: "Diskon persentase maksimal 99%. Untuk potongan Rp10.000, pilih Potongan nominal (IDR).",
      });
      return;
    }
    if (draft.discountType === "FIXED" && Number(draft.discountValue) >= Number(draft.price)) {
      setDialog({ title: "Periksa nilai diskon", message: "Diskon nominal harus lebih kecil daripada harga paket." });
      return;
    }
    setSavingId(plan.id);
    try {
      const response = await sessionFetch(`/api/admin/plans/${plan.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          price: parseIdrInput(draft.price),
          invitationLimit: draft.invitationLimit.trim() ? Number(draft.invitationLimit) : null,
          designType: draft.designType,
          isActive: draft.isActive,
          discountType: draft.discountType || null,
          discountValue: draft.discountType ? Number(draft.discountValue) : null,
          discountStartsAt: draft.discountStartsAt ? new Date(draft.discountStartsAt).toISOString() : null,
          discountEndsAt: draft.discountEndsAt ? new Date(draft.discountEndsAt).toISOString() : null,
        }),
      });
      const body = await response.text();
      const result = body ? JSON.parse(body) as { error?: string } : {};
      if (!response.ok) throw new Error(result.error ?? "Plan gagal diperbarui.");
      setDialog({ title: "Perubahan tersimpan", message: `${plan.name} berhasil diperbarui.` });
      router.refresh();
    } catch (saveError) {
      setDialog({
        title: "Perubahan gagal disimpan",
        message: saveError instanceof Error ? saveError.message : "Plan gagal diperbarui.",
      });
    } finally {
      setSavingId("");
    }
  }

  async function deactivatePlan(plan: Plan) {
    if (!plan.isActive) return;
    if (!(await confirmAction({
      title: `Nonaktifkan paket ${plan.name}?`,
      text: "Paket tidak akan tersedia untuk pilihan baru.",
      confirmButtonText: "Nonaktifkan paket",
    }))) return;
    setDialog(null);
    setDeactivatingId(plan.id);
    try {
      const response = await sessionFetch(`/api/admin/plans/${plan.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isActive: false }),
      });
      const body = await response.text();
      const result = body ? JSON.parse(body) as { error?: string } : {};
      if (!response.ok) throw new Error(result.error ?? "Paket gagal dinonaktifkan.");
      setDrafts((current) => ({ ...current, [plan.id]: { ...current[plan.id], isActive: false } }));
      setDialog({ title: "Paket dinonaktifkan", message: `${plan.name} berhasil dinonaktifkan.` });
      router.refresh();
    } catch (deactivateError) {
      setDialog({
        title: "Paket gagal dinonaktifkan",
        message: deactivateError instanceof Error ? deactivateError.message : "Paket gagal dinonaktifkan.",
      });
    } finally {
      setDeactivatingId("");
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-5 py-8">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Master plan</p>
      <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Paket dan harga</h1>
      <p className="mt-2 text-sm text-[#756e63]">Atur harga, diskon persentase/nominal, dan periode promo untuk paket 100, 200, atau 500 tamu.</p>
      <form onSubmit={createPlan} className="mt-6 rounded-3xl border border-[#dfd5c4] bg-white p-5">
        <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">Buat paket baru</h2>
        <p className="mt-1 text-xs text-[#827866]">Paket akan tampil ke pelanggan jika diaktifkan dan harganya lebih dari Rp0.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block text-sm">Nama paket
            <Input name="name" required minLength={2} maxLength={80} className="mt-1.5 w-full rounded-xl border border-[#ded4c2] px-3 py-2.5" placeholder="Contoh: Paket Premium" />
          </label>
          <label className="block text-sm">Kuota undangan tamu
            <Input name="guestLimit" type="number" min={1} max={100000} required defaultValue={100} className="mt-1.5 w-full rounded-xl border border-[#ded4c2] px-3 py-2.5" />
          </label>
          <label className="block text-sm">Periode
            <NativeSelect name="interval" defaultValue="MONTH" className="mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3 py-2.5">
              <option value="MONTH">Bulanan</option>
              <option value="YEAR">Tahunan</option>
            </NativeSelect>
          </label>
          <label className="block text-sm">Versi desain
            <NativeSelect name="designType" defaultValue="ORIGINAL" className="mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3 py-2.5">
              <option value="ORIGINAL">Original</option>
              <option value="PREMIUM">Premium</option>
            </NativeSelect>
          </label>
          <label className="block text-sm">Batas undangan
            <Input name="invitationLimit" type="number" min={1} max={10000} className="mt-1.5 w-full rounded-xl border border-[#ded4c2] px-3 py-2.5" placeholder="Kosong = unlimited" />
            <span className="mt-1 block text-xs text-[#827866]">Berlaku untuk paket bulanan maupun tahunan.</span>
          </label>
          <label className="block text-sm">Harga normal (IDR)
            <Input
              name="price"
              type="text"
              inputMode="numeric"
              required
              value={formatIdrInput(newPrice)}
              onChange={(event) => setNewPrice(event.target.value.replace(/\D/g, ""))}
              className="mt-1.5 w-full rounded-xl border border-[#ded4c2] px-3 py-2.5"
            />
          </label>
          <label className="block text-sm sm:col-span-2">Deskripsi
            <Input name="description" maxLength={500} className="mt-1.5 w-full rounded-xl border border-[#ded4c2] px-3 py-2.5" placeholder="Manfaat dan detail paket (opsional)" />
          </label>
          <label className="flex min-h-12 cursor-pointer items-center gap-3 self-end rounded-xl border border-[#ded4c2] bg-[#fbf8f2] px-4 py-3 text-sm font-medium">
            <Input
              name="isActive"
              type="checkbox"
              className="!size-4 !min-w-4 shrink-0 rounded border-[#d7cbb7] p-0 accent-[#9b4e3f] shadow-none"
            />
            <span>Langsung aktifkan</span>
          </label>
        </div>
        <Button disabled={createPending} className="mt-4 rounded-full bg-[#9b4e3f] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
          {createPending ? "Membuat paket..." : "Buat paket"}
        </Button>
      </form>
      <div className="mt-6 space-y-4">
        <h2 className="font-semibold">Paket tersedia ({plans.length})</h2>
        {plans.map((plan) => {
          const draft = drafts[plan.id];
          return (
            <section key={plan.id} className="rounded-3xl border border-[#dfd5c4] bg-white p-5">
              <div className="grid gap-4 sm:grid-cols-[1fr_180px_auto] sm:items-center">
                <div>
                <h2 className="font-semibold">{plan.name}</h2>
                <p className="mt-1 text-xs text-[#827866]">{plan.guestLimit} tamu personal · {plan.interval === "YEAR" ? "12 bulan" : "1 bulan"}</p>
                <p className="mt-1 text-xs text-[#827866]">
                  {plan.invitationLimit === null ? "Undangan unlimited" : `Maksimal ${plan.invitationLimit} undangan`}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#756e63]">Desain {plan.designType === "PREMIUM" ? "Premium" : "Original"}</p>
                {plan.description && <p className="mt-1 text-xs text-[#827866]">{plan.description}</p>}
                </div>
                <label className="block text-sm">Harga normal (IDR)
                  <Input
                    type="text"
                    inputMode="numeric"
                    value={formatIdrInput(draft.price)}
                    onChange={(event) => setDrafts((current) => ({
                      ...current,
                      [plan.id]: { ...draft, price: event.target.value.replace(/\D/g, "") },
                    }))}
                    className="mt-1.5 w-full rounded-xl border border-[#ded4c2] px-3 py-2.5"
                  />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Input type="checkbox" checked={draft.isActive} onChange={(event) => setDrafts((current) => ({ ...current, [plan.id]: { ...draft, isActive: event.target.checked } }))} />
                  Aktif
                </label>
              </div>
              <div className="mt-4 grid gap-3 rounded-2xl bg-[#fbf8f2] p-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="block text-sm">Versi desain
                  <NativeSelect value={draft.designType} onChange={(event) => {
                    const designType = event.target.value === "PREMIUM" ? "PREMIUM" : "ORIGINAL";
                    setDrafts((current) => ({ ...current, [plan.id]: { ...draft, designType } }));
                  }} className="mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3 py-2.5">
                    <option value="ORIGINAL">Original</option>
                    <option value="PREMIUM">Premium</option>
                  </NativeSelect>
                  <span className="mt-1 block text-xs text-[#827866]">Menentukan tampilan semua undangan pelanggan pada paket ini.</span>
                </label>
                <label className="block text-sm">Batas undangan
                  <Input
                    type="number"
                    min={1}
                    max={10000}
                    value={draft.invitationLimit}
                    onChange={(event) => setDrafts((current) => ({ ...current, [plan.id]: { ...draft, invitationLimit: event.target.value } }))}
                    className="mt-1.5 w-full rounded-xl border border-[#ded4c2] px-3 py-2.5"
                    placeholder="Kosong = unlimited"
                  />
                  <span className="mt-1 block text-xs text-[#827866]">Batas berlaku selama periode langganan; kosong berarti unlimited.</span>
                </label>
                <label className="block text-sm">Jenis diskon
                  <NativeSelect value={draft.discountType} onChange={(event) => {
                    const value = event.target.value;
                    const discountType = value === "PERCENT" || value === "FIXED" ? value : "";
                    setDrafts((current) => ({ ...current, [plan.id]: { ...draft, discountType, discountValue: discountType ? draft.discountValue : "" } }));
                  }} className="mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3 py-2.5">
                    <option value="">Tanpa diskon</option>
                    <option value="PERCENT">Persentase (%)</option>
                    <option value="FIXED">Potongan nominal (IDR)</option>
                  </NativeSelect>
                </label>
                <label className="block text-sm">Nilai diskon
                  <Input
                    type="text"
                    inputMode="numeric"
                    disabled={!draft.discountType}
                    value={draft.discountType === "FIXED" ? formatIdrInput(draft.discountValue) : draft.discountValue}
                    onChange={(event) => setDrafts((current) => ({
                      ...current,
                      [plan.id]: {
                        ...draft,
                        discountValue: event.target.value.replace(/\D/g, ""),
                      },
                    }))}
                    className="mt-1.5 w-full rounded-xl border border-[#ded4c2] px-3 py-2.5 disabled:bg-[#f1eee8]"
                  />
                  {draft.discountType === "PERCENT" && (
                    <span className="mt-1 block text-xs text-[#827866]">Maksimal 99%. Untuk potongan rupiah, pilih Potongan nominal (IDR).</span>
                  )}
                </label>
                <label className="block text-sm">Promo mulai (opsional)
                  <Input type="datetime-local" value={draft.discountStartsAt} onChange={(event) => setDrafts((current) => ({ ...current, [plan.id]: { ...draft, discountStartsAt: event.target.value } }))} className="mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3 py-2.5" />
                </label>
                <label className="block text-sm">Promo berakhir (opsional)
                  <Input type="datetime-local" value={draft.discountEndsAt} onChange={(event) => setDrafts((current) => ({ ...current, [plan.id]: { ...draft, discountEndsAt: event.target.value } }))} className="mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3 py-2.5" />
                </label>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#827866]">Diskon berlaku otomatis saat checkout pada periode yang ditentukan.</p>
                <div className="flex flex-wrap gap-2">
                  {plan.isActive ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={savingId === plan.id || deactivatingId === plan.id || deletingId === plan.id}
                      onClick={() => void deactivatePlan(plan)}
                      className="rounded-full border-[#9b4e3f] bg-white px-5 py-2.5 text-sm font-semibold text-[#7c3d34] hover:bg-[#fbf8f2] disabled:border-[#d8d1c5] disabled:bg-[#f5f2ec] disabled:text-[#514940] disabled:opacity-100"
                    >
                      {deactivatingId === plan.id ? "Menonaktifkan..." : "Nonaktifkan paket"}
                    </Button>
                  ) : (
                    <span role="status" className="inline-flex items-center rounded-full border border-[#d8d1c5] bg-[#f5f2ec] px-5 py-2.5 text-sm font-semibold text-[#514940]">
                      Paket nonaktif
                    </span>
                  )}
                  <Button
                    type="button"
                    disabled={savingId === plan.id || deactivatingId === plan.id || deletingId === plan.id}
                    onClick={() => void savePlan(plan)}
                    className="rounded-full bg-[#9b4e3f] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {savingId === plan.id ? "Menyimpan..." : "Simpan perubahan"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={savingId === plan.id || deactivatingId === plan.id || deletingId === plan.id}
                    onClick={() => void deletePlan(plan)}
                    className="rounded-full border-red-200 bg-white px-5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                  >
                    {deletingId === plan.id ? "Menghapus..." : "Hapus paket"}
                  </Button>
                </div>
              </div>
            </section>
          );
        })}
      </div>
      {dialog && (
        <FeedbackDialog
          title={dialog.title}
          message={dialog.message}
          onClose={() => setDialog(null)}
          icon={dialog.title.toLowerCase().includes("gagal") ? "error" : "success"}
        />
      )}
    </main>
  );
}
