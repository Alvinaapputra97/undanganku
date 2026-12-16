import "server-only";

import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLogs, invitations, payments, subscriptionPlans, subscriptions } from "@/lib/db/schema";
import { addPlanPeriod } from "@/lib/midtrans";
import { createInvitationSlug } from "@/lib/invitation-slug";

export type DokuPaymentStatus =
  | "paid"
  | "refunded"
  | "cancelled"
  | "expired"
  | "pending"
  | "not_found"
  | "amount_mismatch";

export async function applyDokuPaymentStatus({
  invoiceNumber,
  amount,
  transactionStatus,
  orderStatus,
  userId,
}: {
  invoiceNumber: string;
  amount: string | number;
  transactionStatus: string;
  orderStatus?: string | null;
  userId?: string;
}): Promise<DokuPaymentStatus> {
  const conditions = [
    eq(payments.provider, "DOKU"),
    eq(payments.providerRef, invoiceNumber),
  ];
  const [payment] = await db.select({
    id: payments.id,
    amount: payments.amount,
    subscriptionId: payments.subscriptionId,
    planInterval: subscriptionPlans.interval,
    invitationId: subscriptions.invitationId,
    invitationTitle: subscriptions.invitationTitle,
    invitationThemeId: subscriptions.invitationThemeId,
    ownerId: subscriptions.userId,
  }).from(payments)
    .innerJoin(subscriptions, eq(payments.subscriptionId, subscriptions.id))
    .innerJoin(subscriptionPlans, eq(subscriptions.planId, subscriptionPlans.id))
    .where(userId
      ? and(...conditions, eq(subscriptions.userId, userId))
      : and(...conditions))
    .limit(1);
  if (!payment) return "not_found";

  const parsedAmount = Number(amount);
  if (!Number.isSafeInteger(parsedAmount) || parsedAmount !== payment.amount) {
    return "amount_mismatch";
  }

  const normalizedTransactionStatus = transactionStatus.toUpperCase();
  const normalizedOrderStatus = orderStatus?.toUpperCase();
  const isPaid = normalizedTransactionStatus === "SUCCESS";
  const isRefunded = normalizedTransactionStatus === "REFUNDED";
  const isCancelled =
    normalizedOrderStatus === "CANCELLED" ||
    normalizedOrderStatus === "ORDER_CANCELLED" ||
    normalizedTransactionStatus === "CANCELLED";
  const isExpired = normalizedOrderStatus === "ORDER_EXPIRED" || normalizedTransactionStatus === "EXPIRED";

  if (!isPaid && !isRefunded && !isCancelled && !isExpired) return "pending";

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM payments WHERE id = ${payment.id} FOR UPDATE`);
    const [currentPayment] = await tx.select({ status: payments.status })
      .from(payments).where(eq(payments.id, payment.id)).limit(1);
    if (!currentPayment) throw new Error("Payment disappeared during DOKU status processing.");
    if (currentPayment.status === "CANCELLED") return "cancelled";

    if (isPaid) {
      if (currentPayment.status === "PAID") return "paid";
      if (currentPayment.status === "REFUNDED") return "refunded";

      const startsAt = new Date();
      await tx.update(payments).set({ status: "PAID", paidAt: startsAt })
        .where(eq(payments.id, payment.id));
      await tx.update(subscriptions).set({
        isActive: true,
        startsAt,
        endsAt: addPlanPeriod(startsAt, payment.planInterval),
      }).where(eq(subscriptions.id, payment.subscriptionId));
      if (!payment.invitationId && payment.invitationTitle && payment.invitationThemeId) {
        const slug = createInvitationSlug(payment.invitationTitle);
        if (!slug) throw new Error("Invitation title could not be converted to a slug.");
        const [invitation] = await tx.insert(invitations).values({
          ownerId: payment.ownerId,
          title: payment.invitationTitle,
          slug,
          themeId: payment.invitationThemeId,
        }).returning({ id: invitations.id });
        if (!invitation) throw new Error("Invitation was not created after DOKU payment.");
        await tx.update(subscriptions).set({ invitationId: invitation.id })
          .where(eq(subscriptions.id, payment.subscriptionId));
      }
      await tx.insert(auditLogs).values({
        action: "PAYMENT_STATUS_CHANGED",
        entity: "PAYMENT",
        entityId: payment.id,
        metadata: { from: currentPayment.status, to: "PAID", provider: "DOKU" },
      });
      return "paid";
    }

    if (currentPayment.status === "REFUNDED") return "refunded";
    if (isExpired && currentPayment.status === "PAID") return "paid";
    if (isCancelled && currentPayment.status === "PAID") return "paid";

    const nextStatus = isRefunded ? "REFUNDED" : isCancelled ? "CANCELLED" : "FAILED";
    if (currentPayment.status !== nextStatus) {
      await tx.update(payments).set({ status: nextStatus }).where(eq(payments.id, payment.id));
      await tx.insert(auditLogs).values({
        action: "PAYMENT_STATUS_CHANGED",
        entity: "PAYMENT",
        entityId: payment.id,
        metadata: { from: currentPayment.status, to: nextStatus, provider: "DOKU" },
      });
      if (currentPayment.status === "PAID" || isRefunded) {
        await tx.update(subscriptions).set({ isActive: false })
          .where(eq(subscriptions.id, payment.subscriptionId));
      }
    }
    return isRefunded ? "refunded" : isCancelled ? "cancelled" : "expired";
  });
}
