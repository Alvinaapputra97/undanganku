import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { isSameOrigin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { invitationGuestbookEntries, invitations } from "@/lib/db/schema";

const guestbookEntrySchema = z.object({
  name: z.string().trim().min(2).max(120),
  address: z.string().trim().min(3).max(300),
}).strict();

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Data buku tamu tidak valid." }, { status: 400 });
  }
  const parsed = guestbookEntrySchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data buku tamu tidak valid." }, { status: 400 });
  }

  const { slug } = await params;
  const [invitation] = await db.select({ id: invitations.id }).from(invitations).where(and(
    eq(invitations.slug, slug),
    eq(invitations.status, "PUBLISHED"),
    isNull(invitations.deletedAt),
  )).limit(1);
  if (!invitation) {
    return Response.json({ error: "Undangan tidak ditemukan atau belum diterbitkan." }, { status: 404 });
  }

  try {
    const [entry] = await db.insert(invitationGuestbookEntries).values({
      invitationId: invitation.id,
      name: parsed.data.name,
      address: parsed.data.address,
    }).returning({
      id: invitationGuestbookEntries.id,
      name: invitationGuestbookEntries.name,
      createdAt: invitationGuestbookEntries.createdAt,
    });
    if (!entry) throw new Error("Guestbook entry was not created.");
    return Response.json({ entry: { ...entry, createdAt: entry.createdAt.toISOString() } }, { status: 201 });
  } catch (error) {
    console.error("Could not save invitation guestbook entry:", error);
    return Response.json({ error: "Buku tamu gagal disimpan. Silakan coba kembali." }, { status: 500 });
  }
}
