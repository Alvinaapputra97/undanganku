import { z } from "zod";
import { and, eq, gt, ne, sql } from "drizzle-orm";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { auditLogs, subscriptionPlans, subscriptions, users } from "@/lib/db/schema";

const updateSchema = z.object({
  planId: z.string().min(1).max(64),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  isActive: z.boolean(),
}).refine((value) => new Date(value.endsAt) > new Date(value.startsAt), {
  message: "Tanggal berakhir harus setelah tanggal mulai.",
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  const admin = await getAdminSession();
  if (!admin) {
    return Response.json({ error: "Silakan login sebagai admin." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Data langganan tidak valid." }, { status: 400 });
  }
  const parsed = updateSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data langganan tidak valid." }, { status: 400 });
  }
  if (
    parsed.data.isActive &&
    (new Date(parsed.data.startsAt) > new Date() || new Date(parsed.data.endsAt) <= new Date())
  ) {
    return Response.json({ error: "Langganan aktif harus sedang berada dalam periode yang berlaku." }, { status: 400 });
  }

  const { id } = await params;
  const [current] = await db.select({ id: subscriptions.id, userId: subscriptions.userId, deletedAt: users.deletedAt })
    .from(subscriptions).innerJoin(users, eq(subscriptions.userId, users.id))
    .where(eq(subscriptions.id, id)).limit(1);
  if (!current || current.deletedAt) {
    return Response.json({ error: "Langganan atau pelanggannya tidak ditemukan." }, { status: 404 });
  }

  const [plan] = await db.select({ id: subscriptionPlans.id }).from(subscriptionPlans).where(and(
    eq(subscriptionPlans.id, parsed.data.planId), eq(subscriptionPlans.isActive, true),
  )).limit(1);
  if (!plan) {
    return Response.json({ error: "Paket tidak ditemukan atau sudah dinonaktifkan." }, { status: 404 });
  }

  try {
    await db.transaction(async (tx) => {
      if (parsed.data.isActive) {
        await tx.execute(sql`SELECT id FROM users WHERE id = ${current.userId} FOR UPDATE`);
        const [active] = await tx.select({ id: subscriptions.id }).from(subscriptions).where(and(
          eq(subscriptions.userId, current.userId),
          ne(subscriptions.id, id),
          eq(subscriptions.isActive, true),
          gt(subscriptions.endsAt, new Date()),
        )).limit(1);
        if (active) throw new Error("CUSTOMER_ALREADY_HAS_ACTIVE_SUBSCRIPTION");
      }
      const [updated] = await tx.update(subscriptions).set({
        planId: plan.id,
        startsAt: new Date(parsed.data.startsAt),
        endsAt: new Date(parsed.data.endsAt),
        isActive: parsed.data.isActive,
      }).where(eq(subscriptions.id, id)).returning({ id: subscriptions.id });
      if (!updated) throw new Error("SUBSCRIPTION_NOT_FOUND");
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "UPDATE",
        entity: "SUBSCRIPTION",
        entityId: id,
        metadata: { planId: plan.id, isActive: parsed.data.isActive },
      });
    });
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "CUSTOMER_ALREADY_HAS_ACTIVE_SUBSCRIPTION") {
      return Response.json({ error: "Pelanggan sudah memiliki paket aktif lainnya." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "SUBSCRIPTION_NOT_FOUND") {
      return Response.json({ error: "Langganan tidak ditemukan." }, { status: 404 });
    }
    console.error("Could not update subscription:", error);
    return Response.json({ error: "Langganan gagal diperbarui." }, { status: 500 });
  }
}
