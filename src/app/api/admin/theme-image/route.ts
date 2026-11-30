import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import { CloudinaryConfigurationError, CloudinaryUploadError, uploadThemeImage } from "@/lib/cloudinary";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  if (!(await getAdminSession())) {
    return Response.json({ error: "Silakan login sebagai admin." }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_IMAGE_BYTES + 32 * 1024) {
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
    const url = await uploadThemeImage(file, "nusantara-wedding/themes");
    return Response.json({ url }, { status: 201 });
  } catch (error) {
    if (error instanceof CloudinaryConfigurationError) {
      return Response.json({ error: error.message }, { status: 503 });
    }
    if (error instanceof CloudinaryUploadError) {
      if (file.size > MAX_IMAGE_BYTES) {
        return Response.json({ error: error.message }, { status: 413 });
      }
      if (file.size === 0 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        return Response.json({ error: error.message }, { status: 415 });
      }
      return Response.json({ error: error.message }, { status: 502 });
    }
    console.error("Could not upload theme image:", error);
    return Response.json({ error: "Cloudinary gagal mengunggah gambar." }, { status: 502 });
  }
}
