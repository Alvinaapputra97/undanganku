import { z } from "zod";
import { and, eq, isNull } from "drizzle-orm";
import { createAdminSession, isSameOrigin, sessionSecret, verifyPassword } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(256),
});

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  try {
    sessionSecret();
  } catch {
    return Response.json(
      { error: "Sesi admin belum dikonfigurasi. Administrator perlu mengatur ADMIN_SESSION_SECRET." },
      { status: 503 },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Format login tidak valid." }, { status: 400 });
  }

  const parsed = credentialsSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: "Email atau kata sandi tidak valid." }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const [user] = await db.select().from(users)
    .where(and(eq(users.email, email), isNull(users.deletedAt))).limit(1);
  const passwordMatches = verifyPassword(parsed.data.password, user?.passwordHash ?? null);

  if (!user || user.role !== "ADMIN" || !passwordMatches) {
    return Response.json({ error: "Email atau kata sandi salah." }, { status: 401 });
  }

  await createAdminSession(user.id);
  return Response.json({ ok: true });
}
