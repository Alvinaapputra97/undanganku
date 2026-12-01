import { isValidLocalMediaFilename, readLocalMedia } from "@/lib/media-storage";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ filename: string }> },
) {
  const { filename } = await params;
  if (!isValidLocalMediaFilename(filename)) {
    return Response.json({ error: "File tidak ditemukan." }, { status: 404 });
  }

  try {
    const media = await readLocalMedia(filename);
    if (!media) return Response.json({ error: "File tidak ditemukan." }, { status: 404 });
    return new Response(media.data, {
      headers: {
        "Content-Type": media.contentType,
        "Content-Length": media.data.byteLength.toString(),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return Response.json({ error: "File tidak ditemukan." }, { status: 404 });
    }
    console.error("Could not read local media file:", error);
    return Response.json({ error: "File tidak dapat dibaca." }, { status: 500 });
  }
}
