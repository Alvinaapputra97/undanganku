import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { createDokuSignature, hasValidDokuSignature } from "@/lib/doku";
import { getDokuConfig } from "@/lib/integration-settings";
import { addPlanPeriod } from "@/lib/midtrans";
import { db } from "@/lib/db";
import { auditLogs, payments, subscriptionPlans, subscriptions } from "@/lib/db/schema";

const notificationSchema = z.object({
  order: z.object({
    invoice_number: z.string().min(1).max(64),
    amount: z.union([z.number(), z.string()]),
    status: z.string().optional(),
  }).passthrough(),
  transaction: z.object({
    status: z.string().min(1),
  }).passthrough(),
}).passthrough();

const notificationPath = "/api/payments/doku";

function validAmount(remote: string | number, expected: number) {
  const parsed = Number(remote);
  return Number.isSafeInteger(parsed) && parsed === expected;
}

export async function POST(request: Request) {
  const doku = await getDokuConfig();
  if (!doku.clientId || !doku.secretKey) {
    return Response.json({ error: "Payment notification is not configured." }, { status: 503 });
  }

  const clientId = request.headers.get("client-id");
  const requestId = request.headers.get("request-id");
  const requestTimestamp = request.headers.get("request-timestamp");
  const suppliedSignature = request.headers.get("signature");
  if (
    clientId !== doku.clientId ||
    !requestId ||
    requestId.length > 128 ||
    !requestTimestamp ||
    !suppliedSignature
  ) {
    return Response.json({ error: "Invalid notification signature." }, { status: 401 });
  }

  const rawBody = await request.text();
  const expectedSignature = createDokuSignature({
    clientId,
    requestId,
    timestamp: requestTimestamp,
    timestampHeader: "Request-Timestamp",
    requestTarget: notificationPath,
    body: rawBody,
    secretKey: doku.secretKey,
  });
  if (!hasValidDokuSignature(expectedSignature, suppliedSignature)) {
    return Response.json({ error: "Invalid notification signature." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: "Invalid notification." }, { status: 400 });
  }
  const parsed = notificationSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: "Invalid notification." }, { status: 400 });
  }

  const notification = parsed.data;
  const [payment] = await db.select({
    id: payments.id,
    amount: payments.amount,
    status: payments.status,
    subscriptionId: payments.subscriptionId,
    planInterval: subscriptionPlans.interval,
  }).from(payments)
    .innerJoin(subscriptions, eq(payments.subscriptionId, subscriptions.id))
    .innerJoin(subscriptionPlans, eq(subscriptions.planId, subscriptionPlans.id))
    .where(and(
      eq(payments.provider, "DOKU"),
      eq(payments.providerRef, notification.order.invoice_number),
    ))
    .limit(1);
  if (!payment) {
    return Response.json({ error: "Order not found." }, { status: 404 });
  }
  if (!validAmount(notification.order.amount, payment.amount)) {
    return Response.json({ error: "Amount mismatch." }, { status: 400 });
  }

  const transactionStatus = notification.transaction.status.toUpperCase();
  const orderStatus = notification.order.status?.toUpperCase();
  const isPaid = transactionStatus === "SUCCESS";
  const isRefunded = transactionStatus === "REFUNDED";
  const isExpired = orderStatus === "ORDER_EXPIRED" || transactionStatus === "EXPIRED";

  if (transactionStatus === "FAILED" && !isExpired) {
    return Response.json({ ok: true, status: "ignored" });
  }
  if (!isPaid && !isRefunded && !isExpired) {
    return Response.json({ ok: true, status: "pending" });
  }

  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM payments WHERE id = ${payment.id} FOR UPDATE`);
    const [currentPayment] = await tx.select({ status: payments.status })
      .from(payments).where(eq(payments.id, payment.id)).limit(1);
    if (!currentPayment) throw new Error("Payment disappeared during notification processing.");

    if (isPaid) {
      if (currentPayment.status === "PAID" || currentPayment.status === "REFUNDED") return;
      const startsAt = new Date();
      await tx.update(payments).set({ status: "PAID", paidAt: startsAt }).where(eq(payments.id, payment.id));
      await tx.update(subscriptions).set({
        isActive: true,
        startsAt,
        endsAt: addPlanPeriod(startsAt, payment.planInterval),
      }).where(eq(subscriptions.id, payment.subscriptionId));
      await tx.insert(auditLogs).values({
        action: "PAYMENT_STATUS_CHANGED",
        entity: "PAYMENT",
        entityId: payment.id,
        metadata: { from: currentPayment.status, to: "PAID", provider: "DOKU" },
      });
      return;
    }

    if (isRefunded || isExpired) {
      if (isExpired && currentPayment.status === "PAID") return;
      const nextStatus = isRefunded ? "REFUNDED" : "FAILED";
      if (currentPayment.status === nextStatus) return;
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
  });

  return Response.json({ ok: true, status: isPaid ? "paid" : isRefunded ? "refunded" : "expired" });
}
