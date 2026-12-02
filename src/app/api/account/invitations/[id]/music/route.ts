import { getMediaStorageConfig } from "@/lib/integration-settings";
import {
  handleS3CompatibleClientUpload,
  handleVercelBlobClientUpload,
  MediaStorageError,
  MEDIA_SIZE_LIMITS,
  saveLocalMedia,
} from "@/lib/media-storage";
import { authorizeInvitationMediaUpload } from "@/lib/media-upload-auth";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const storage = await getMediaStorageConfig();
    await authorizeInvitationMediaUpload(request, id, false);
    const headers = new Headers({ "Cache-Control": "no-store" });
    if (storage.provider === "vercel_blob") {
      headers.set("x-vercel-blob-upload-mode", storage.vercelBlobUploadMode);
    }
    return Response.json({ ok: true }, { headers });
  } catch (error) {
    if (error instanceof MediaStorageError) {
      return Response.json({ error: error.message }, {
        status: error.status,
        headers: { "Cache-Control": "no-store" },
      });
    }
    console.error("Could not authorize invitation music upload:", error);
    return Response.json({ error: "Akses upload musik gagal diperiksa." }, {
      status: 500,
      headers: { "Cache-Control": "no-store" },
    });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const storage = await getMediaStorageConfig();
  const authorize = () => authorizeInvitationMediaUpload(request, id);

  if (storage.provider === "vercel_blob") {
    return handleVercelBlobClientUpload(
      request,
      "audio",
      authorize,
      storage.vercelBlobToken,
      storage.vercelBlobUploadMode,
    );
  }
  if (storage.provider === "s3_compatible") {
    return handleS3CompatibleClientUpload(request, "audio", authorize, storage.s3);
  }

  try {
    await authorize();
    if (Number(request.headers.get("content-length") ?? 0) > MEDIA_SIZE_LIMITS.audio + 32 * 1024) {
      return Response.json({ error: "Ukuran musik maksimal 20 MB." }, { status: 413 });
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return Response.json({ error: "File musik tidak dapat dibaca." }, { status: 400 });
    }
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return Response.json({ error: "Pilih file musik terlebih dahulu." }, { status: 400 });
    }

    const url = await saveLocalMedia(file, "audio");
    return Response.json({ url }, { status: 201 });
  } catch (error) {
    if (error instanceof MediaStorageError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error("Could not save invitation music locally:", error);
    return Response.json({ error: "Musik undangan gagal disimpan." }, { status: 500 });
  }
}
