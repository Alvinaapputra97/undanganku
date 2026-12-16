import { z } from "zod";
import { and, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { getAccountSession } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { isDokuEnabled } from "@/lib/integration-settings";
import { addPlanPeriod } from "@/lib/midtrans";
import { db } from "@/lib/db";
import { auditLogs, invitationThemes, invitations, payments, subscriptionPlans, subscriptions } from "@/lib/db/schema";
import { createInvitationSlug } from "@/lib/invitation-slug";

const selectionSchema = z.object({
  planId: z.string().min(1).max(64),
  invitationTitle: z.string().trim().min(2).max(120).optional(),
  themeId: z.string().min(1).max(64).optional(),
}).strict().refine((value) => Boolean(value.invitationTitle) === Boolean(value.themeId), {
  message: "Nama undangan dan tema harus diisi bersama.",
});

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  const user = await getAccountSession();
  if (!user) {
    return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  }
  if (await isDokuEnabled()) {
    return Response.json({ error: "Pembayaran DOKU diperlukan untuk memilih paket." }, { status: 409 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Paket tidak valid." }, { status: 400 });
  }
  const parsed = selectionSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: "Paket tidak valid." }, { status: 400 });
  }

  const [plan] = await db.select().from(subscriptionPlans).where(and(
    eq(subscriptionPlans.id, parsed.data.planId),
    eq(subscriptionPlans.isActive, true),
    gt(subscriptionPlans.price, 0),
  )).limit(1);
  if (!plan) {
    return Response.json({ error: "Paket tidak tersedia." }, { status: 404 });
  }
  if (parsed.data.themeId) {
    const [theme] = await db.select({ id: invitationThemes.id }).from(invitationThemes).where(and(
      eq(invitationThemes.id, parsed.data.themeId),
      eq(invitationThemes.isActive, true),
      isNull(invitationThemes.deletedAt),
    )).limit(1);
    if (!theme) return Response.json({ error: "Tema tidak tersedia." }, { status: 404 });
  }
  const invitationSlug = parsed.data.invitationTitle
    ? createInvitationSlug(parsed.data.invitationTitle)
    : null;
  if (parsed.data.invitationTitle && !invitationSlug) {
    return Response.json({ error: "Nama undangan tidak valid." }, { status: 400 });
  }

  const startsAt = new Date();
  try {
    const subscription = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT id FROM users WHERE id = ${user.id} FOR UPDATE`);
      const current = await tx.select({ id: subscriptions.id }).from(subscriptions).where(and(
        eq(subscriptions.userId, user.id),
        inArray(subscriptions.id, tx.select({ id: payments.subscriptionId }).from(payments)
          .where(eq(payments.status, "PENDING"))),
      )).limit(1);
      if (current.length) throw new Error("PENDING_PAYMENT_EXISTS");

      const [created] = await tx.insert(subscriptions).values({
        userId: user.id,
        planId: plan.id,
        invitationTitle: parsed.data.invitationTitle ?? null,
        invitationThemeId: parsed.data.themeId ?? null,
        startsAt,
        endsAt: addPlanPeriod(startsAt, plan.interval),
        isActive: true,
      }).returning({ id: subscriptions.id });
      if (!created) throw new Error("SUBSCRIPTION_CREATION_FAILED");
      let invitationId: string | null = null;
      if (parsed.data.invitationTitle && parsed.data.themeId && invitationSlug) {
        const [invitation] = await tx.insert(invitations).values({
          ownerId: user.id,
          title: parsed.data.invitationTitle,
          slug: invitationSlug,
          themeId: parsed.data.themeId,
        }).returning({ id: invitations.id });
        if (!invitation) throw new Error("INVITATION_CREATION_FAILED");
        invitationId = invitation.id;
        await tx.update(subscriptions).set({ invitationId })
          .where(eq(subscriptions.id, created.id));
      }
      await tx.insert(auditLogs).values({
        actorId: user.id,
        action: "SELECT_PLAN",
        entity: "SUBSCRIPTION",
        entityId: created.id,
        metadata: { planId: plan.id, isActive: true, invitationId },
      });
      return { ...created, invitationId };
    });
    return Response.json({ subscription }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "PENDING_PAYMENT_EXISTS") {
      return Response.json({ error: "Selesaikan pembayaran tertunda sebelum membuat pesanan paket lain." }, { status: 409 });
    }
    console.error("Could not select package without payment:", error);
    return Response.json({ error: "Paket gagal dipilih." }, { status: 500 });
  }
}
