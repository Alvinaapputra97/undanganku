import "server-only";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { hashSessionToken } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export const ACCOUNT_SESSION_COOKIE = "nusantara_customer_session";

export async function createAccountSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await prisma.session.create({
    data: { userId, sessionToken: hashSessionToken(token), expires },
  });

  const cookieStore = await cookies();
  cookieStore.set(ACCOUNT_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function getAccountSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCOUNT_SESSION_COOKIE)?.value;
  if (!token || !/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;

  const session = await prisma.session.findUnique({
    where: { sessionToken: hashSessionToken(token) },
    include: { user: true },
  });

  if (
    !session ||
    session.expires <= new Date() ||
    session.user.role !== "CUSTOMER" ||
    session.user.deletedAt
  ) {
    return null;
  }

  return session.user;
}

export async function destroyAccountSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCOUNT_SESSION_COOKIE)?.value;
  if (token && /^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    await prisma.session.deleteMany({
      where: { sessionToken: hashSessionToken(token) },
    });
  }
  cookieStore.delete(ACCOUNT_SESSION_COOKIE);
}
