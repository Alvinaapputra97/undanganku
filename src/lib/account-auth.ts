import "server-only";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { and, desc, eq, gt, lte } from "drizzle-orm";
import { hashSessionToken } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { sessions, subscriptionPlans, subscriptions } from "@/lib/db/schema";
import { normalizeInvitationDesignType } from "@/lib/invitation-design";
import { SESSION_IDLE_TIMEOUT_MS } from "@/lib/session-config";

export const ACCOUNT_SESSION_COOKIE = "nusantara_customer_session";

export async function createAccountSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_IDLE_TIMEOUT_MS);
  await db.insert(sessions).values({ userId, sessionToken: hashSessionToken(token), expires });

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
  if (!token) return null;
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;

  const session = await db.query.sessions.findFirst({
    where: eq(sessions.sessionToken, hashSessionToken(token)),
    with: { user: true },
  });
  const now = new Date();

  if (
    !session ||
    session.expires <= now ||
    session.expires.getTime() > now.getTime() + SESSION_IDLE_TIMEOUT_MS ||
    session.user.role !== "CUSTOMER" ||
    session.user.deletedAt
  ) {
    await db.delete(sessions).where(eq(sessions.sessionToken, hashSessionToken(token)));
    return null;
  }

  return session.user;
}

export async function refreshAccountSession() {
  const user = await getAccountSession();
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCOUNT_SESSION_COOKIE)?.value;
  if (!user || !token || !/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    if (token) cookieStore.delete(ACCOUNT_SESSION_COOKIE);
    return false;
  }

  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_IDLE_TIMEOUT_MS);
  const [refreshedSession] = await db
    .update(sessions)
    .set({ expires })
    .where(and(
      eq(sessions.sessionToken, hashSessionToken(token)),
      eq(sessions.userId, user.id),
      gt(sessions.expires, now),
    ))
    .returning({ id: sessions.id });

  if (!refreshedSession) {
    cookieStore.delete(ACCOUNT_SESSION_COOKIE);
    return false;
  }

  cookieStore.set(ACCOUNT_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
  return true;
}

export async function hasActiveAccountSubscription(userId: string, invitationId?: string) {
  const now = new Date();
  if (invitationId) {
    const [invitationSubscription] = await db
      .select({
        isActive: subscriptions.isActive,
        endsAt: subscriptions.endsAt,
      })
      .from(subscriptions)
      .where(and(
        eq(subscriptions.userId, userId),
        eq(subscriptions.invitationId, invitationId),
      ))
      .limit(1);
    if (invitationSubscription) {
      return invitationSubscription.isActive && invitationSubscription.endsAt > now;
    }
  }

  const [subscription] = await db
    .select({ id: subscriptions.id })
    .from(subscriptions)
    .where(and(
      eq(subscriptions.userId, userId),
      eq(subscriptions.isActive, true),
      gt(subscriptions.endsAt, now),
    ))
    .limit(1);
  return Boolean(subscription);
}

export async function getAccountInvitationDesignType(userId: string, invitationId?: string) {
  if (invitationId) {
    const [invitationSubscription] = await db
      .select({ designType: subscriptionPlans.designType })
      .from(subscriptions)
      .innerJoin(subscriptionPlans, eq(subscriptions.planId, subscriptionPlans.id))
      .where(and(
        eq(subscriptions.userId, userId),
        eq(subscriptions.invitationId, invitationId),
      ))
      .limit(1);
    if (invitationSubscription) {
      return normalizeInvitationDesignType(invitationSubscription.designType);
    }
  }

  // Keep the published invitation's design tied to its latest activated package after expiry.
  const [subscription] = await db
    .select({ designType: subscriptionPlans.designType })
    .from(subscriptions)
    .innerJoin(subscriptionPlans, eq(subscriptions.planId, subscriptionPlans.id))
    .where(and(
      eq(subscriptions.userId, userId),
      eq(subscriptions.isActive, true),
    ))
    .orderBy(desc(subscriptions.endsAt))
    .limit(1);
  return normalizeInvitationDesignType(subscription?.designType);
}

export async function hasExpiredAccountSubscription(userId: string) {
  const [subscription] = await db
    .select({ id: subscriptions.id })
    .from(subscriptions)
    .where(and(eq(subscriptions.userId, userId), lte(subscriptions.endsAt, new Date())))
    .orderBy(desc(subscriptions.endsAt))
    .limit(1);
  return Boolean(subscription);
}

export async function destroyAccountSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCOUNT_SESSION_COOKIE)?.value;
  if (token && /^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    await db.delete(sessions).where(eq(sessions.sessionToken, hashSessionToken(token)));
  }
  cookieStore.delete(ACCOUNT_SESSION_COOKIE);
}
