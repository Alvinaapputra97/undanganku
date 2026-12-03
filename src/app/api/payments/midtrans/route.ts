import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { addPlanPeriod, midtransApiBaseUrl, midtransAuthorization } from "@/lib/midtrans";
import { getMidtransConfig } from "@/lib/integration-settings";
import { db } from "@/lib/db";
import { auditLogs, payments, subscriptionPlans, subscriptions } from "@/lib/db/schema";

const notificationSchema = z.object({
  order_id: z.string().min(1).max(50),
  status_code: z.string(),
  gross_amount: z.string(),
  signature_key: z.string().regex(/^[a-f0-9]{128}$/i),
});

type StatusResponse = {
  order_id?: unknown;
  gross_amount?: unknown;
  transaction_status?: unknown;
  fraud_status?: unknown;
};

function validAmount(remote: unknown, expected: number) {
  if (typeof remote !== "string" && typeof remote !== "number") return false;
  const parsed = Number(remote);
  return Number.isFinite(parsed) && parsed === expected;
}

export async function POST(request: Request) {
  const midtrans = await getMidtransConfig();
  const serverKey = midtrans.serverKey;
  if (!serverKey) {
    return Response.json({ error: "Payment notification is not configured." }, { status: 503 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid notification." }, { status: 400 });
  }
  const parsed = notificationSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: "Invalid notification." }, { status: 400 });
  }

  const notification = parsed.data;
  const expectedSignature = createHash("sha512")
    .update(`${notification.order_id}${notification.status_code}${notification.gross_amount}${serverKey}`)
    .digest();
  const suppliedSignature = Buffer.from(notification.signature_key, "hex");
  if (!timingSafeEqual(expectedSignature, suppliedSignature)) {
    return Response.json({ error: "Invalid signature." }, { status: 401 });
  }

  const [payment] = await db.select({
    id: payments.id,
    amount: payments.amount,
    status: payments.status,
    subscriptionId: payments.subscriptionId,
    planInterval: subscriptionPlans.interval,
  }).from(payments)
    .innerJoin(subscriptions, eq(payments.subscriptionId, subscriptions.id))
    .innerJoin(subscriptionPlans, eq(subscriptions.planId, subscriptionPlans.id))
    .where(and(eq(payments.provider, "MIDTRANS"), eq(payments.providerRef, notification.order_id)))
    .limit(1);
  if (!payment) {
    return Response.json({ error: "Order not found." }, { status: 404 });
  }
  if (!validAmount(notification.gross_amount, payment.amount)) {
    return Response.json({ error: "Amount mismatch." }, { status: 400 });
  }

  let statusResponse: Response;
  try {
    statusResponse = await fetch(
      `${midtransApiBaseUrl(midtrans.isProduction)}/v2/${encodeURIComponent(notification.order_id)}/status`,
      {
        headers: {
          Authorization: midtransAuthorization(serverKey),
          Accept: "application/json",
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("Could not verify Midtrans transaction status:", error);
    return Response.json({ error: "Unable to verify payment status." }, { status: 503 });
  }

  let status: StatusResponse | null = null;
  try {
    status = (await statusResponse.json()) as StatusResponse;
  } catch {
    status = null;
  }
  if (!statusResponse.ok || status?.order_id !== notification.order_id) {
    return Response.json({ error: "Unable to verify payment status." }, { status: 503 });
  }
  if (!validAmount(status.gross_amount, payment.amount)) {
    return Response.json({ error: "Verified payment amount mismatch." }, { status: 400 });
  }

  const transactionStatus = status.transaction_status;
  const isPaid =
    (transactionStatus === "settlement" ||
      (transactionStatus === "capture" && status.fraud_status === "accept")) &&
    status.fraud_status === "accept";
  const isRefunded =
    transactionStatus === "refund" ||
    transactionStatus === "partial_refund" ||
    transactionStatus === "chargeback" ||
    transactionStatus === "partial_chargeback";
  const isFailed = ["deny", "cancel", "expire", "failure"].includes(String(transactionStatus));

  if (!isPaid && !isRefunded && !isFailed) {
    await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT id FROM payments WHERE id = ${payment.id} FOR UPDATE`);
      const [currentPayment] = await tx.select({ status: payments.status })
        .from(payments).where(eq(payments.id, payment.id)).limit(1);
      if (currentPayment && currentPayment.status !== "PENDING") {
        await tx.update(payments).set({ status: "PENDING" }).where(eq(payments.id, payment.id));
        await tx.insert(auditLogs).values({
          action: "PAYMENT_STATUS_CHANGED",
          entity: "PAYMENT",
          entityId: payment.id,
          metadata: { from: currentPayment.status, to: "PENDING", provider: "MIDTRANS" },
        });
      }
    });
    return Response.json({ ok: true, status: "pending" });
  }

  await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM payments WHERE id = ${payment.id} FOR UPDATE`);
    const [currentPayment] = await tx.select({ status: payments.status })
      .from(payments).where(eq(payments.id, payment.id)).limit(1);
    if (!currentPayment) throw new Error("Payment disappeared during notification processing.");

    if (isPaid) {
      if (currentPayment.status === "PAID") return;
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
        metadata: { from: currentPayment.status, to: "PAID", provider: "MIDTRANS" },
      });
      return;
    }

    if (isRefunded || isFailed) {
      const nextStatus = isRefunded ? "REFUNDED" : "FAILED";
      await tx.update(payments).set({ status: nextStatus })
        .where(eq(payments.id, payment.id));
      if (currentPayment.status !== nextStatus) {
        await tx.insert(auditLogs).values({
          action: "PAYMENT_STATUS_CHANGED",
          entity: "PAYMENT",
          entityId: payment.id,
          metadata: { from: currentPayment.status, to: nextStatus, provider: "MIDTRANS" },
        });
      }
      if (currentPayment.status === "PAID" || isRefunded) {
        await tx.update(subscriptions).set({ isActive: false })
          .where(eq(subscriptions.id, payment.subscriptionId));
      }
    }
  });

  return Response.json({ ok: true, status: isPaid ? "paid" : isRefunded ? "refunded" : "failed" });
}
