import { z } from "zod";
import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { getAccountSession } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { isMidtransEnabled } from "@/lib/integration-settings";
import { addPlanPeriod } from "@/lib/midtrans";
import { db } from "@/lib/db";
import { auditLogs, payments, subscriptionPlans, subscriptions } from "@/lib/db/schema";

const selectionSchema = z.object({ planId: z.string().min(1).max(64) });

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  const user = await getAccountSession();
  if (!user) {
    return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  }
  if (await isMidtransEnabled()) {
    return Response.json({ error: "Pembayaran Midtrans diperlukan untuk memilih paket." }, { status: 409 });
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

  const startsAt = new Date();
  try {
    const subscription = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT id FROM users WHERE id = ${user.id} FOR UPDATE`);
      const current = await tx.select({ id: subscriptions.id }).from(subscriptions).where(and(
        eq(subscriptions.userId, user.id),
        inArray(subscriptions.id, tx.select({ id: payments.subscriptionId }).from(payments)
          .where(eq(payments.status, "PENDING"))),
      )).limit(1);
      const active = await tx.select({ id: subscriptions.id }).from(subscriptions).where(and(
        eq(subscriptions.userId, user.id),
        eq(subscriptions.isActive, true),
        gt(subscriptions.endsAt, startsAt),
      )).limit(1);
      if (current.length || active.length) throw new Error("SUBSCRIPTION_OR_PAYMENT_EXISTS");

      const [created] = await tx.insert(subscriptions).values({
        userId: user.id,
        planId: plan.id,
        startsAt,
        endsAt: addPlanPeriod(startsAt, plan.interval),
        isActive: true,
      }).returning({ id: subscriptions.id });
      if (!created) throw new Error("SUBSCRIPTION_CREATION_FAILED");
      await tx.insert(auditLogs).values({
        actorId: user.id,
        action: "SELECT_PLAN",
        entity: "SUBSCRIPTION",
        entityId: created.id,
        metadata: { planId: plan.id, isActive: true },
      });
      return created;
    });
    return Response.json({ subscription }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "SUBSCRIPTION_OR_PAYMENT_EXISTS") {
      return Response.json({ error: "Akun sudah memiliki paket aktif atau pembayaran tertunda." }, { status: 409 });
    }
    console.error("Could not select package without payment:", error);
    return Response.json({ error: "Paket gagal dipilih." }, { status: 500 });
  }
}
