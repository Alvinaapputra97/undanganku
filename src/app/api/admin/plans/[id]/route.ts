import { z } from "zod";
import { count, eq } from "drizzle-orm";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { auditLogs, payments, subscriptionPlans, subscriptions } from "@/lib/db/schema";

const planSchema = z.object({
  price: z.number().int().min(0).max(1_000_000_000),
  invitationLimit: z.number().int().min(1).max(10_000).nullable(),
  designType: z.enum(["ORIGINAL", "PREMIUM"]),
  isActive: z.boolean(),
  discountType: z.enum(["PERCENT", "FIXED"]).nullable(),
  discountValue: z.number().int().min(1).max(1_000_000_000).nullable(),
  discountStartsAt: z.string().datetime().nullable(),
  discountEndsAt: z.string().datetime().nullable(),
}).superRefine((plan, context) => {
  if ((plan.discountType === null) !== (plan.discountValue === null)) {
    context.addIssue({ code: "custom", message: "Tipe dan nilai diskon harus diisi bersama atau dikosongkan bersama." });
  }
  if (plan.discountType === "PERCENT" && plan.discountValue !== null && plan.discountValue > 99) {
    context.addIssue({ code: "custom", message: "Diskon persentase maksimal 99% agar harga tetap di atas Rp0." });
  }
  if (plan.discountType === "FIXED" && plan.discountValue !== null && plan.discountValue >= plan.price) {
    context.addIssue({ code: "custom", message: "Diskon nominal harus lebih kecil daripada harga paket." });
  }
  if (plan.discountStartsAt && plan.discountEndsAt && new Date(plan.discountEndsAt) <= new Date(plan.discountStartsAt)) {
    context.addIssue({ code: "custom", message: "Waktu akhir diskon harus setelah waktu mulai." });
  }
});

const activeStatusSchema = z.object({ isActive: z.boolean() }).strict();

export async function DELETE(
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

  const { id } = await params;
  try {
    const result = await db.transaction(async (tx) => {
      const [plan] = await tx.select({
        id: subscriptionPlans.id,
        name: subscriptionPlans.name,
      }).from(subscriptionPlans).where(eq(subscriptionPlans.id, id)).limit(1);
      if (!plan) return { kind: "missing" as const };

      const [subscriptionCount] = await tx.select({ value: count() })
        .from(subscriptions).where(eq(subscriptions.planId, id));
      const [paymentCount] = await tx.select({ value: count() })
        .from(payments)
        .innerJoin(subscriptions, eq(payments.subscriptionId, subscriptions.id))
        .where(eq(subscriptions.planId, id));

      await tx.delete(subscriptions).where(eq(subscriptions.planId, id));

      const [deleted] = await tx.delete(subscriptionPlans)
        .where(eq(subscriptionPlans.id, id))
        .returning({ id: subscriptionPlans.id });
      if (!deleted) return { kind: "missing" as const };

      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "DELETE",
        entity: "PLAN",
        entityId: deleted.id,
        metadata: {
          name: plan.name,
          deletedSubscriptionCount: subscriptionCount.value,
          deletedPaymentCount: paymentCount.value,
        },
      });
      return { kind: "deleted" as const, subscriptionCount: subscriptionCount.value, paymentCount: paymentCount.value };
    });

    if (result.kind === "missing") {
      return Response.json({ error: "Paket tidak ditemukan." }, { status: 404 });
    }
    return Response.json({ ok: true });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23503"
    ) {
      return Response.json({
        error: "Paket sudah digunakan oleh langganan dan tidak dapat dihapus. Nonaktifkan paket agar tidak dipilih untuk pembelian baru.",
      }, { status: 409 });
    }
    console.error("Could not delete subscription plan:", error);
    return Response.json({ error: "Paket gagal dihapus." }, { status: 500 });
  }
}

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
    return Response.json({ error: "Data plan tidak valid." }, { status: 400 });
  }

  const activeStatus = activeStatusSchema.safeParse(payload);
  if (activeStatus.success) {
    const { id } = await params;
    try {
      const plan = await db.transaction(async (tx) => {
        const [updated] = await tx.update(subscriptionPlans)
          .set({ isActive: activeStatus.data.isActive })
          .where(eq(subscriptionPlans.id, id))
          .returning({ id: subscriptionPlans.id });
        if (updated) {
          await tx.insert(auditLogs).values({
            actorId: admin.id,
            action: activeStatus.data.isActive ? "ACTIVATE" : "DEACTIVATE",
            entity: "PLAN",
            entityId: updated.id,
          });
        }
        return updated;
      });
      if (!plan) return Response.json({ error: "Plan tidak ditemukan." }, { status: 404 });
      return Response.json({ ok: true });
    } catch (error) {
      console.error("Could not update subscription plan status:", error);
      return Response.json({ error: "Status plan gagal diperbarui." }, { status: 500 });
    }
  }

  const parsed = planSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data plan tidak valid." }, { status: 400 });
  }
  if ((parsed.data.isActive && parsed.data.price <= 0) || (parsed.data.discountType !== null && parsed.data.discountValue === null)) {
    return Response.json({ error: "Plan aktif harus memiliki harga lebih dari Rp0 dan konfigurasi diskon yang valid." }, { status: 400 });
  }

  const { id } = await params;
  try {
    const [existingPlan] = await db.select({ id: subscriptionPlans.id })
      .from(subscriptionPlans).where(eq(subscriptionPlans.id, id)).limit(1);
    if (!existingPlan) {
      return Response.json({ error: "Plan tidak ditemukan." }, { status: 404 });
    }
    const plan = await db.transaction(async (tx) => {
      const [updated] = await tx.update(subscriptionPlans).set({
        ...parsed.data,
        discountStartsAt: parsed.data.discountStartsAt ? new Date(parsed.data.discountStartsAt) : null,
        discountEndsAt: parsed.data.discountEndsAt ? new Date(parsed.data.discountEndsAt) : null,
      }).where(eq(subscriptionPlans.id, id)).returning({
        id: subscriptionPlans.id,
        price: subscriptionPlans.price,
        isActive: subscriptionPlans.isActive,
        discountType: subscriptionPlans.discountType,
        discountValue: subscriptionPlans.discountValue,
        designType: subscriptionPlans.designType,
      });
      if (updated) {
        await tx.insert(auditLogs).values({
          actorId: admin.id,
          action: "UPDATE",
          entity: "PLAN",
          entityId: updated.id,
          metadata: {
            price: updated.price,
            isActive: updated.isActive,
            discountType: updated.discountType,
            discountValue: updated.discountValue,
            designType: updated.designType,
          },
        });
      }
      return updated;
    });
    if (!plan) return Response.json({ error: "Plan tidak ditemukan." }, { status: 404 });
    return Response.json({ plan });
  } catch (error) {
    console.error("Could not update subscription plan:", error);
    return Response.json({ error: "Plan gagal diperbarui." }, { status: 500 });
  }
}
