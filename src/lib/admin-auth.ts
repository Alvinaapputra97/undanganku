import "server-only";

import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { sessions } from "@/lib/db/schema";

export const ADMIN_SESSION_COOKIE = "nusantara_admin_session";
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;

export function sessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("ADMIN_SESSION_SECRET must be at least 32 bytes.");
  }
  return secret;
}

export function hashPassword(password: string, salt = randomBytes(16).toString("hex")) {
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, storedHash: string | null) {
  if (!storedHash) return false;

  const [algorithm, salt, expectedHex] = storedHash.split("$");
  if (algorithm !== "scrypt" || !salt || !expectedHex || !/^[a-f0-9]{128}$/i.test(expectedHex)) {
    return false;
  }

  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  return timingSafeEqual(actual, expected);
}

export function hashSessionToken(token: string) {
  return createHash("sha256").update(`${sessionSecret()}:${token}`).digest("hex");
}

export async function createAdminSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DURATION_MS);

  await db.insert(sessions).values({
    userId,
    sessionToken: hashSessionToken(token),
    expires,
  });

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function getAdminSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return null;
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    cookieStore.delete(ADMIN_SESSION_COOKIE);
    return null;
  }

  const session = await db.query.sessions.findFirst({
    where: eq(sessions.sessionToken, hashSessionToken(token)),
    with: { user: true },
  });

  if (
    !session ||
    session.expires <= new Date() ||
    session.user.role !== "ADMIN" ||
    session.user.deletedAt
  ) {
    await db.delete(sessions).where(eq(sessions.sessionToken, hashSessionToken(token)));
    cookieStore.delete(ADMIN_SESSION_COOKIE);
    return null;
  }

  return session.user;
}

export async function destroyAdminSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (token && /^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    await db.delete(sessions).where(eq(sessions.sessionToken, hashSessionToken(token)));
  }
  cookieStore.delete(ADMIN_SESSION_COOKIE);
}

export function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return origin !== null && origin === new URL(request.url).origin;
}
