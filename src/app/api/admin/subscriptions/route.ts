import { z } from "zod";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { auditLogs, subscriptionPlans, subscriptions, users } from "@/lib/db/schema";

const subscriptionSchema = z.object({
  userId: z.string().min(1).max(64),
  planId: z.string().min(1).max(64),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  isActive: z.boolean(),
}).refine((value) => new Date(value.endsAt) > new Date(value.startsAt), {
  message: "Tanggal berakhir harus setelah tanggal mulai.",
});

export async function POST(request: Request) {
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
  const parsed = subscriptionSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data langganan tidak valid." }, { status: 400 });
  }
  if (
    parsed.data.isActive &&
    (new Date(parsed.data.startsAt) > new Date() || new Date(parsed.data.endsAt) <= new Date())
  ) {
    return Response.json({ error: "Langganan aktif harus sedang berada dalam periode yang berlaku." }, { status: 400 });
  }

  const [customer] = await db.select({ id: users.id }).from(users).where(and(
    eq(users.id, parsed.data.userId), eq(users.role, "CUSTOMER"), isNull(users.deletedAt),
  )).limit(1);
  if (!customer) {
    return Response.json({ error: "Pelanggan tidak ditemukan atau sudah dinonaktifkan." }, { status: 404 });
  }
  const [plan] = await db.select({ id: subscriptionPlans.id }).from(subscriptionPlans).where(and(
    eq(subscriptionPlans.id, parsed.data.planId), eq(subscriptionPlans.isActive, true),
  )).limit(1);
  if (!plan) {
    return Response.json({ error: "Paket tidak ditemukan atau sudah dinonaktifkan." }, { status: 404 });
  }

  try {
    const subscription = await db.transaction(async (tx) => {
      if (parsed.data.isActive) {
        await tx.execute(sql`SELECT id FROM users WHERE id = ${customer.id} FOR UPDATE`);
        const [active] = await tx.select({ id: subscriptions.id }).from(subscriptions).where(and(
          eq(subscriptions.userId, customer.id),
          eq(subscriptions.isActive, true),
          gt(subscriptions.endsAt, new Date()),
        )).limit(1);
        if (active) throw new Error("CUSTOMER_ALREADY_HAS_ACTIVE_SUBSCRIPTION");
      }

      const [created] = await tx.insert(subscriptions).values({
        userId: customer.id,
        planId: plan.id,
        startsAt: new Date(parsed.data.startsAt),
        endsAt: new Date(parsed.data.endsAt),
        isActive: parsed.data.isActive,
      }).returning({ id: subscriptions.id });
      if (!created) throw new Error("Subscription was not created.");
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "MANUAL_ASSIGN",
        entity: "SUBSCRIPTION",
        entityId: created.id,
        metadata: { userId: customer.id, planId: plan.id },
      });
      return created;
    });
    return Response.json({ subscription }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "CUSTOMER_ALREADY_HAS_ACTIVE_SUBSCRIPTION") {
      return Response.json({ error: "Pelanggan sudah memiliki paket aktif. Nonaktifkan paket lama terlebih dahulu." }, { status: 409 });
    }
    console.error("Could not manually assign subscription:", error);
    return Response.json({ error: "Langganan gagal dibuat." }, { status: 500 });
  }
}
