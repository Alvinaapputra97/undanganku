import { randomUUID } from "node:crypto";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { getAccountSession } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { createDokuGetSignature, dokuApiBaseUrl, hasValidDokuSignature } from "@/lib/doku";
import { getDokuConfig } from "@/lib/integration-settings";
import { db } from "@/lib/db";
import { payments, subscriptions } from "@/lib/db/schema";
import { applyDokuPaymentStatus } from "@/lib/doku-payment-status";

const checkStatusResponseSchema = z.object({
  order: z.object({
    invoice_number: z.string().min(1).max(64),
    amount: z.union([z.number(), z.string()]),
    status: z.string().optional(),
  }).passthrough(),
  transaction: z.object({
    status: z.string().min(1),
  }).passthrough(),
}).passthrough();

const statusRequestSchema = z.object({
  subscriptionId: z.string().min(1).max(64).optional(),
}).strict();

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  const user = await getAccountSession();
  if (!user) {
    return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  }

  const requestBody = await request.text();
  let subscriptionId: string | undefined;
  if (requestBody) {
    let payload: unknown;
    try {
      payload = JSON.parse(requestBody);
    } catch {
      return Response.json({ error: "Permintaan pemeriksaan status tidak valid." }, { status: 400 });
    }
    const parsedRequest = statusRequestSchema.safeParse(payload);
    if (!parsedRequest.success) {
      return Response.json({ error: "Permintaan pemeriksaan status tidak valid." }, { status: 400 });
    }
    subscriptionId = parsedRequest.data.subscriptionId;
  }

  const [payment] = await db.select({
    invoiceNumber: payments.providerRef,
    createdAt: payments.createdAt,
    status: payments.status,
    subscriptionId: subscriptions.id,
    invitationId: subscriptions.invitationId,
  }).from(payments)
    .innerJoin(subscriptions, eq(payments.subscriptionId, subscriptions.id))
    .where(subscriptionId
      ? and(
          eq(subscriptions.id, subscriptionId),
          eq(subscriptions.userId, user.id),
          eq(payments.provider, "DOKU"),
        )
      : and(
          eq(subscriptions.userId, user.id),
          eq(payments.provider, "DOKU"),
          eq(payments.status, "PENDING"),
        ))
    .orderBy(desc(payments.createdAt))
    .limit(1);
  if (subscriptionId && !payment) {
    return Response.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }
  if (payment?.status === "PAID") {
    return Response.json({ status: "paid", invitationId: payment.invitationId });
  }
  if (payment?.status === "REFUNDED") {
    return Response.json({ status: "refunded", invitationId: payment.invitationId });
  }
  if (payment?.status === "CANCELLED") {
    return Response.json({ status: "cancelled", invitationId: payment.invitationId });
  }
  if (payment?.status === "FAILED") {
    return Response.json({ status: "expired", invitationId: payment.invitationId });
  }
  if (!payment?.invoiceNumber) {
    return Response.json({ status: "none" });
  }

  const retryAfterSeconds = Math.ceil((60_000 - (Date.now() - payment.createdAt.getTime())) / 1_000);
  if (retryAfterSeconds > 0) {
    return Response.json({ status: "pending", retryAfterSeconds });
  }

  const doku = await getDokuConfig();
  if (!doku.clientId || !doku.secretKey) {
    return Response.json({ error: "Pembayaran belum dikonfigurasi. Hubungi administrator." }, { status: 503 });
  }

  const requestId = randomUUID();
  const requestTimestamp = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const requestTarget = `/orders/v1/status/${encodeURIComponent(payment.invoiceNumber)}`;
  const url = `${dokuApiBaseUrl(doku.isProduction)}${requestTarget}`;
  const signature = createDokuGetSignature({
    clientId: doku.clientId,
    requestId,
    timestamp: requestTimestamp,
    timestampHeader: "Request-Timestamp",
    requestTarget,
    secretKey: doku.secretKey,
  });

  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: {
        "Client-Id": doku.clientId,
        "Request-Id": requestId,
        "Request-Timestamp": requestTimestamp,
        Signature: `HMACSHA256=${signature.toString("base64")}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
  } catch (error) {
    console.error("Could not check DOKU payment status:", {
      requestId,
      mode: doku.isProduction ? "production" : "sandbox",
      url,
      errorType: error instanceof Error ? error.name : typeof error,
    });
    return Response.json({ error: "Status pembayaran belum dapat diperiksa. Coba lagi nanti." }, { status: 502 });
  }

  const responseBody = await response.text();
  const responseClientId = response.headers.get("client-id");
  const responseRequestId = response.headers.get("request-id");
  const responseTimestamp = response.headers.get("response-timestamp");
  const responseSignature = response.headers.get("signature");
  const expectedResponseSignature = responseClientId && responseRequestId && responseTimestamp
    ? createDokuGetSignature({
        clientId: responseClientId,
        requestId: responseRequestId,
        timestamp: responseTimestamp,
        timestampHeader: "Response-Timestamp",
        requestTarget,
        secretKey: doku.secretKey,
      })
    : null;
  const responseSignatureValid = expectedResponseSignature
    ? hasValidDokuSignature(expectedResponseSignature, responseSignature)
    : false;
  if (
    !response.ok ||
    responseClientId !== doku.clientId ||
    responseRequestId !== requestId ||
    !expectedResponseSignature ||
    !responseSignatureValid
  ) {
    console.error("DOKU Check Status response rejected:", {
      requestId,
      mode: doku.isProduction ? "production" : "sandbox",
      url,
      status: response.status,
      responseOk: response.ok,
      responseClientIdMatches: responseClientId === doku.clientId,
      responseRequestIdMatches: responseRequestId === requestId,
      hasResponseTimestamp: Boolean(responseTimestamp),
      hasResponseSignature: Boolean(responseSignature),
      responseSignatureValid,
      contentType: response.headers.get("content-type"),
      bodyBytes: Buffer.byteLength(responseBody),
    });
    return Response.json({ error: "Status pembayaran belum dapat diverifikasi oleh DOKU." }, { status: 502 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(responseBody);
  } catch {
    console.error("DOKU Check Status returned invalid JSON:", { requestId, bodyBytes: Buffer.byteLength(responseBody) });
    return Response.json({ error: "Respons status pembayaran dari DOKU tidak valid." }, { status: 502 });
  }
  const parsed = checkStatusResponseSchema.safeParse(payload);
  if (!parsed.success) {
    console.error("DOKU Check Status returned an invalid payload:", {
      requestId,
      issues: parsed.error.issues.map(({ code, path }) => ({ code, path })),
    });
    return Response.json({ error: "Respons status pembayaran dari DOKU tidak valid." }, { status: 502 });
  }
  if (parsed.data.order.invoice_number !== payment.invoiceNumber) {
    console.error("DOKU Check Status returned a different invoice:", { requestId });
    return Response.json({ error: "Invoice pembayaran dari DOKU tidak cocok." }, { status: 502 });
  }

  const status = await applyDokuPaymentStatus({
    invoiceNumber: parsed.data.order.invoice_number,
    amount: parsed.data.order.amount,
    transactionStatus: parsed.data.transaction.status,
    orderStatus: parsed.data.order.status,
    userId: user.id,
  });
  if (status === "not_found") {
    return Response.json({ error: "Pembayaran tidak ditemukan." }, { status: 404 });
  }
  if (status === "amount_mismatch") {
    console.error("DOKU Check Status amount mismatch:", { requestId, invoiceNumber: payment.invoiceNumber });
    return Response.json({ error: "Nominal pembayaran DOKU tidak cocok." }, { status: 409 });
  }

  console.info("DOKU Check Status processed:", { requestId, invoiceNumber: payment.invoiceNumber, status });
  const [updatedSubscription] = await db.select({ invitationId: subscriptions.invitationId })
    .from(subscriptions).where(and(
      eq(subscriptions.id, payment.subscriptionId),
      eq(subscriptions.userId, user.id),
    )).limit(1);
  return Response.json({ status, invitationId: updatedSubscription?.invitationId ?? null });
}
