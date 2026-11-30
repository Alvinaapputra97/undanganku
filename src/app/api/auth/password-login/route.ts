import { z } from "zod";
import { createAccountSession } from "@/lib/account-auth";
import { isSameOrigin, verifyPassword } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(256),
});

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Email atau kata sandi tidak valid." }, { status: 400 });
  }

  const parsed = credentialsSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: "Email atau kata sandi tidak valid." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase() },
    select: { id: true, role: true, deletedAt: true, passwordHash: true },
  });
  const validPassword = verifyPassword(parsed.data.password, user?.passwordHash ?? null);
  if (!user || user.role !== "CUSTOMER" || user.deletedAt || !validPassword) {
    return Response.json({ error: "Email atau kata sandi salah." }, { status: 401 });
  }

  await createAccountSession(user.id);
  return Response.json({ ok: true, redirectTo: "/akun" });
}
