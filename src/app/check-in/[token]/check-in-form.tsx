"use client";

import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { useState, type FormEvent } from "react";
import { formatDateTime } from "@/lib/date-format";
import SweetAlertNotice from "@/components/sweet-alert-notice";

type CheckInData = { attendeeCount: number; checkedInAt: string } | null;

export default function CheckInForm({
  token,
  guestName,
  invitationTitle,
  maxAttendees,
  initialCheckIn,
}: {
  token: string;
  guestName: string;
  invitationTitle: string;
  maxAttendees: number;
  initialCheckIn: CheckInData;
}) {
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [attendeeCount, setAttendeeCount] = useState(initialCheckIn?.attendeeCount ?? 1);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      const response = await fetch(`/api/check-in/${token}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ attendeeCount }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Check-in gagal dicatat.");
      setCheckIn({
        attendeeCount: result.attendeeCount,
        checkedInAt: result.checkedInAt,
      });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Check-in gagal dicatat.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f8f4ec] px-5 py-10">
      <section className="w-full max-w-lg rounded-3xl border border-[#dfd5c4] bg-white p-7 shadow-xl shadow-[#2d261f]/5 sm:p-9">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Buku tamu digital</p>
        <h1 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-semibold leading-tight">{invitationTitle}</h1>
        <p className="mt-3 text-sm text-[#756e63]">Undangan untuk <strong className="text-[#2d261f]">{guestName}</strong></p>

        {checkIn ? (
          <div className="mt-7 rounded-2xl border border-[#d9e4d3] bg-[#f1f6ee] p-5">
            <p className="font-semibold text-[#46613d]">Kehadiran sudah tercatat</p>
            <p className="mt-2 text-sm text-[#52644b]">{checkIn.attendeeCount} orang · {formatDateTime(checkIn.checkedInAt)}</p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-7">
            <label htmlFor="attendeeCount" className="block text-sm font-medium">Jumlah orang yang hadir (termasuk Anda)</label>
            <NativeSelect id="attendeeCount" value={attendeeCount} onChange={(event) => setAttendeeCount(Number(event.target.value))} className="mt-2 w-full rounded-xl border border-[#ded4c2] bg-white px-4 py-3 text-sm outline-none focus:border-[#9b4e3f]">
              {Array.from({ length: maxAttendees }, (_, index) => index + 1).map((count) => (
                <option key={count} value={count}>{count} orang</option>
              ))}
            </NativeSelect>
            {error && <SweetAlertNotice message={error} icon="error" />}
            <Button disabled={pending} className="mt-5 w-full rounded-full bg-[#9b4e3f] px-5 py-3 font-semibold text-white disabled:opacity-60">
              {pending ? "Mencatat kehadiran..." : "Konfirmasi kehadiran"}
            </Button>
            <p className="mt-4 text-center text-xs leading-5 text-[#827866]">Tautan ini hanya dapat digunakan satu kali untuk check-in.</p>
          </form>
        )}
      </section>
    </main>
  );
}
