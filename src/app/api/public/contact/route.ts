import { z } from "zod";
import { isSameOrigin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { contactMessages } from "@/lib/db/schema";

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(10).max(3000),
}).strict();

const rateLimitWindowMs = 15 * 60_000;
const requestsPerWindow = 5;
const rateLimits = new Map<string, { count: number; expiresAt: number }>();

function isRateLimited(request: Request) {
  let address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  for (const [key, limit] of rateLimits) {
    if (limit.expiresAt <= now) rateLimits.delete(key);
  }
  if (!rateLimits.has(address) && rateLimits.size >= 5000) address = "overflow";
  const current = rateLimits.get(address);
  if (!current) {
    rateLimits.set(address, { count: 1, expiresAt: now + rateLimitWindowMs });
    return false;
  }
  if (current.count >= requestsPerWindow) return true;
  current.count += 1;
  return false;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > 10_000) {
    return Response.json({ error: "Pesan terlalu besar." }, { status: 413 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Format pesan tidak valid." }, { status: 400 });
  }
  const parsed = contactSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data pesan tidak valid." }, { status: 400 });
  }
  if (isRateLimited(request)) {
    return Response.json(
      { error: "Terlalu banyak pesan. Silakan coba kembali dalam beberapa menit." },
      { status: 429, headers: { "Retry-After": "900" } },
    );
  }

  try {
    const [saved] = await db.insert(contactMessages).values({
      name: parsed.data.name,
      email: parsed.data.email.toLowerCase(),
      message: parsed.data.message,
    }).returning({ id: contactMessages.id });
    if (!saved) throw new Error("Contact message was not saved.");
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("Could not save contact message:", error);
    return Response.json({ error: "Pesan belum dapat disimpan. Coba lagi nanti." }, { status: 500 });
  }
}
