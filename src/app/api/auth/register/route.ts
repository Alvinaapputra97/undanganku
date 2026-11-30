import { isSameOrigin } from "@/lib/admin-auth";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  return Response.json(
    { error: "Pendaftaran harus diverifikasi dengan OTP. Minta kode melalui halaman daftar." },
    { status: 410 },
  );
}
