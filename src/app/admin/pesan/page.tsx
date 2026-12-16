import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import AdminNav from "../admin-nav";
import { getAdminSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { contactMessages } from "@/lib/db/schema";
import AdminDeleteButton from "../admin-delete-button";

async function ContactMessagesContent() {
  await connection();
  if (!(await getAdminSession())) redirect("/admin/login");
  const messages = await db.select().from(contactMessages)
    .orderBy(desc(contactMessages.createdAt))
    .limit(200);

  return (
    <>
      <AdminNav />
      <main className="mx-auto min-h-screen max-w-6xl bg-[#f8f4ec] px-5 py-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Sistem</p>
        <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Pesan masuk</h1>
        <p className="mt-2 text-sm text-[#756e63]">Pesan dari formulir Hubungi kami. Menampilkan 200 pesan terbaru.</p>
        <div className="mt-6 space-y-3">
          {messages.map((message) => (
            <article key={message.id} className="rounded-2xl border border-[#dfd5c4] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{message.name}</h2>
                  <a href={`mailto:${message.email}`} className="mt-1 inline-block text-sm text-[#9b4e3f] underline">
                    {message.email}
                  </a>
                </div>
                <time dateTime={message.createdAt.toISOString()} className="text-xs text-[#827866]">
                  {new Intl.DateTimeFormat("id-ID", {
                    dateStyle: "long",
                    timeStyle: "short",
                    timeZone: "Asia/Jakarta",
                  }).format(message.createdAt)}
                </time>
              </div>
              <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-[#514940]">{message.message}</p>
              <div className="mt-4">
                <AdminDeleteButton
                  endpoint={`/api/admin/records/contact-message/${encodeURIComponent(message.id)}`}
                  title="Hapus pesan ini secara permanen?"
                  text="Pesan yang dihapus tidak dapat dipulihkan."
                  successMessage="Pesan berhasil dihapus."
                />
              </div>
            </article>
          ))}
          {!messages.length && (
            <p className="rounded-2xl border border-dashed border-[#d7cbb7] bg-white p-8 text-center text-sm text-[#756e63]">
              Belum ada pesan masuk.
            </p>
          )}
        </div>
      </main>
    </>
  );
}

export default function AdminContactMessagesPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-[#756e63]">Memuat pesan...</p>}>
      <ContactMessagesContent />
    </Suspense>
  );
}
