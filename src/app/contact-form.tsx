"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import SweetAlertNotice from "@/components/sweet-alert-notice";

const fieldClass = "mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-4 py-3 text-sm outline-none focus:border-[#9b4e3f]";

export default function ContactForm() {
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setNotice("");
    setError("");
    const form = event.currentTarget;
    const data = new FormData(form);

    try {
      const response = await fetch("/api/public/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          email: data.get("email"),
          message: data.get("message"),
        }),
      });
      const result = await response.json().catch(() => null) as { error?: unknown } | null;
      if (!response.ok) {
        throw new Error(typeof result?.error === "string" ? result.error : "Pesan gagal dikirim.");
      }
      form.reset();
      setNotice("Pesan berhasil dikirim. Terima kasih sudah menghubungi kami.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Pesan gagal dikirim.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submitMessage} className="mt-6 grid gap-4 rounded-3xl border border-[#dfd5c4] bg-white p-5 sm:grid-cols-2 sm:p-7">
      <label className="block text-sm font-medium">
        Nama
        <Input name="name" required minLength={2} maxLength={120} autoComplete="name" className={fieldClass} />
      </label>
      <label className="block text-sm font-medium">
        Email
        <Input name="email" type="email" required maxLength={254} autoComplete="email" className={fieldClass} />
      </label>
      <label className="block text-sm font-medium sm:col-span-2">
        Keluhan atau pertanyaan
        <Textarea name="message" required minLength={10} maxLength={3000} rows={5} className={fieldClass} />
      </label>
      {error && <SweetAlertNotice message={error} icon="error" />}
      {notice && <SweetAlertNotice message={notice} icon="success" />}
      <div className="sm:col-span-2">
        <Button disabled={pending} className="w-full rounded-full bg-[#9b4e3f] px-6 py-3 text-sm font-semibold text-white hover:bg-[#824033] disabled:opacity-60 sm:w-auto">
          {pending ? "Mengirim..." : "Kirim pesan"}
        </Button>
      </div>
    </form>
  );
}
