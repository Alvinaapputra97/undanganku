export default function CreateInvitationPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f8f4ec] px-5 text-center">
      <div className="max-w-md rounded-3xl border border-[#dfd5c4] bg-white p-8">
        <h1 className="font-[family-name:var(--font-cormorant)] text-3xl font-semibold">Masuk untuk mengatur undangan</h1>
        <p className="mt-3 text-sm leading-6 text-[#756e63]">Editor tersimpan kini tersedia di akun pembuat. Tamu hanya dapat melihat undangan yang telah diterbitkan.</p>
        <a href="/login" className="mt-6 inline-block rounded-full bg-[#9b4e3f] px-5 py-3 text-sm font-semibold text-white">Masuk dengan email</a>
      </div>
    </main>
  );
}
