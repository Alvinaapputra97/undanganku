"use client";

import { useState, type FormEvent } from "react";
import { Bot, LoaderCircle, MessageCircle, Send, X } from "lucide-react";
import SweetAlertNotice from "@/components/sweet-alert-notice";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const initialMessage: ChatMessage = {
  role: "assistant",
  content: "Halo! Saya bisa membantu menjawab pertanyaan tentang undangan, tema, dan paket Satu Moment.",
};

export default function PublicChatAssistant() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([initialMessage]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || pending) return;
    if (content.length > 700) {
      setError("Pesan maksimal 700 karakter.");
      return;
    }

    const nextMessages = [...messages, { role: "user" as const, content }];
    setMessages(nextMessages);
    setDraft("");
    setError("");
    setPending(true);

    try {
      const response = await fetch("/api/public/assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: nextMessages.slice(-6) }),
      });
      const result = await response.json() as { answer?: unknown; error?: unknown };
      const answer = result.answer;
      if (!response.ok || typeof answer !== "string") {
        throw new Error(typeof result.error === "string" ? result.error : "Asisten tidak dapat menjawab saat ini.");
      }
      setMessages((current) => [...current, { role: "assistant", content: answer }]);
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Pesan gagal dikirim.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-[60]">
      {open && (
        <section
          aria-label="Chat dengan asisten AI"
          className="mb-3 flex h-[min(34rem,calc(100dvh-7rem))] w-[min(23rem,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-3xl border border-[#dfd5c4] bg-[#fffdf9] shadow-[0_24px_80px_-28px_rgba(39,29,20,0.55)]"
        >
          <header className="flex items-center justify-between bg-[#7c3d34] px-4 py-3 text-white">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-full bg-white/15">
                <Bot aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">Asisten Satu Moment</h2>
                <p className="text-[11px] text-white/75">Tema, paket &amp; undangan</p>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Tutup chat" className="rounded-full p-2 hover:bg-white/15">
              <X aria-hidden="true" className="size-4" />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {messages.map((message, index) => (
              <div
                key={`${index}-${message.role}`}
                className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-5 ${
                  message.role === "user"
                    ? "ml-auto rounded-br-md bg-[#9b4e3f] text-white"
                    : "rounded-bl-md border border-[#eee5d9] bg-white text-[#443c33]"
                }`}
              >
                {message.content}
              </div>
            ))}
            {pending && (
              <p className="flex items-center gap-2 text-xs text-[#827866]">
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                Menyusun jawaban...
              </p>
            )}
          </div>

          <div className="border-t border-[#eee5d9] p-3">
            <p className="mb-2 px-1 text-[10px] leading-4 text-[#827866]">
              Jawaban AI dapat keliru. Pesan diproses Google Gemini; jangan kirim data pribadi atau rahasia.
            </p>
            {error && <SweetAlertNotice message={error} icon="error" />}
            <form onSubmit={sendMessage} className="flex items-end gap-2">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.currentTarget.value)}
                maxLength={700}
                rows={2}
                aria-label="Tulis pesan"
                placeholder="Tanyakan sesuatu..."
                className="max-h-24 min-h-11 flex-1 resize-none rounded-2xl border border-[#ded4c2] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#9b4e3f] focus:ring-2 focus:ring-[#9b4e3f]/15"
              />
              <button
                type="submit"
                disabled={pending || !draft.trim()}
                aria-label="Kirim pesan"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-[#9b4e3f] text-white transition hover:bg-[#7c3d34] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send aria-hidden="true" className="size-4" />
              </button>
            </form>
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-label={open ? "Tutup asisten AI" : "Buka asisten AI"}
        className="ml-auto flex h-14 items-center gap-2 rounded-full bg-[#9b4e3f] px-5 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#7c3d34]"
      >
        {open ? <X aria-hidden="true" className="size-5" /> : <MessageCircle aria-hidden="true" className="size-5" />}
        <span>{open ? "Tutup" : "Tanya AI"}</span>
      </button>
    </div>
  );
}
