import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { addPlanPeriod, midtransApiBaseUrl, midtransAuthorization } from "@/lib/midtrans";
import { prisma } from "@/lib/prisma";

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
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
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

  const payment = await prisma.payment.findFirst({
    where: { provider: "MIDTRANS", providerRef: notification.order_id },
    include: { subscription: { include: { plan: true } } },
  });
  if (!payment) {
    return Response.json({ error: "Order not found." }, { status: 404 });
  }
  if (!validAmount(notification.gross_amount, payment.amount)) {
    return Response.json({ error: "Amount mismatch." }, { status: 400 });
  }

  let statusResponse: Response;
  try {
    statusResponse = await fetch(
      `${midtransApiBaseUrl()}/v2/${encodeURIComponent(notification.order_id)}/status`,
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
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "PENDING" },
    });
    return Response.json({ ok: true, status: "pending" });
  }

  await prisma.$transaction(async (tx) => {
    const currentPayment = await tx.payment.findUniqueOrThrow({
      where: { id: payment.id },
      select: { status: true },
    });

    if (isPaid) {
      if (currentPayment.status === "PAID") return;
      const startsAt = new Date();
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: "PAID", paidAt: startsAt },
      });
      await tx.subscription.update({
        where: { id: payment.subscriptionId },
        data: {
          isActive: true,
          startsAt,
          endsAt: addPlanPeriod(startsAt, payment.subscription.plan.interval),
        },
      });
      return;
    }

    if (isRefunded || isFailed) {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: isRefunded ? "REFUNDED" : "FAILED" },
      });
      if (currentPayment.status === "PAID" || isRefunded) {
        await tx.subscription.update({
          where: { id: payment.subscriptionId },
          data: { isActive: false },
        });
      }
    }
  });

  return Response.json({ ok: true, status: isPaid ? "paid" : isRefunded ? "refunded" : "failed" });
}
