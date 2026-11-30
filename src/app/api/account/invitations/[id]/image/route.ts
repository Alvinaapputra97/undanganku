import { getAccountSession } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { CloudinaryConfigurationError, CloudinaryUploadError, uploadThemeImage } from "@/lib/cloudinary";
import { prisma } from "@/lib/prisma";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  const user = await getAccountSession();
  if (!user) return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  const { id } = await params;
  const invitation = await prisma.invitation.findFirst({
    where: { id, ownerId: user.id, deletedAt: null },
    select: { id: true },
  });
  if (!invitation) return Response.json({ error: "Undangan tidak ditemukan." }, { status: 404 });

  if (Number(request.headers.get("content-length") ?? 0) > MAX_IMAGE_BYTES + 32 * 1024) {
    return Response.json({ error: "Ukuran gambar maksimal 5 MB." }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "File gambar tidak dapat dibaca." }, { status: 400 });
  }
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "Pilih file gambar terlebih dahulu." }, { status: 400 });
  }

  try {
    const url = await uploadThemeImage(file, "nusantara-wedding/invitations");
    return Response.json({ url }, { status: 201 });
  } catch (error) {
    if (error instanceof CloudinaryConfigurationError) {
      return Response.json({ error: error.message }, { status: 503 });
    }
    if (error instanceof CloudinaryUploadError) {
      const status = file.size > MAX_IMAGE_BYTES ? 413 : 400;
      return Response.json({ error: error.message }, { status });
    }
    console.error("Could not upload invitation image:", error);
    return Response.json({ error: "Foto undangan gagal diunggah." }, { status: 502 });
  }
}
