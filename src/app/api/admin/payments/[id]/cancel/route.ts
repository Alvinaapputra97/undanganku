import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import { createDokuSignature, dokuApiBaseUrl, hasValidDokuSignature } from "@/lib/doku";
import { getDokuConfig } from "@/lib/integration-settings";
import { db } from "@/lib/db";
import { auditLogs, payments, subscriptions } from "@/lib/db/schema";

const requestTarget = "/checkout/v3/cancellations";

export async function POST(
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
  const [payment] = await db.select({
    id: payments.id,
    subscriptionId: payments.subscriptionId,
    status: payments.status,
    provider: payments.provider,
    invoiceNumber: payments.providerRef,
    originalRequestId: payments.providerRequestId,
  }).from(payments).where(eq(payments.id, id)).limit(1);
  if (!payment) {
    return Response.json({ error: "Pembayaran tidak ditemukan." }, { status: 404 });
  }
  if (payment.status !== "PENDING") {
    return Response.json({ error: "Pembayaran ini sudah tidak menunggu pembayaran." }, { status: 409 });
  }
  if (payment.provider !== "DOKU") {
    return Response.json({ error: "Pembatalan otomatis hanya tersedia untuk pembayaran DOKU." }, { status: 409 });
  }
  if (!payment.invoiceNumber || !payment.originalRequestId) {
    return Response.json({ error: "Pesanan lama ini tidak memiliki ID request DOKU untuk dibatalkan." }, { status: 409 });
  }

  const doku = await getDokuConfig();
  if (!doku.clientId || !doku.secretKey) {
    return Response.json({ error: "Pembayaran belum dikonfigurasi. Hubungi administrator." }, { status: 503 });
  }

  const requestId = randomUUID();
  const requestTimestamp = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const body = JSON.stringify({
    order: { invoice_number: payment.invoiceNumber },
    payment: { original_request_id: payment.originalRequestId },
    note: "cancel order",
  });
  const signature = createDokuSignature({
    clientId: doku.clientId,
    requestId,
    timestamp: requestTimestamp,
    timestampHeader: "Request-Timestamp",
    requestTarget,
    body,
    secretKey: doku.secretKey,
  });

  let response: Response;
  try {
    response = await fetch(`${dokuApiBaseUrl(doku.isProduction)}${requestTarget}`, {
      method: "POST",
      headers: {
        "Client-Id": doku.clientId,
        "Request-Id": requestId,
        "Request-Timestamp": requestTimestamp,
        Signature: `HMACSHA256=${signature.toString("base64")}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body,
      cache: "no-store",
    });
  } catch (error) {
    console.error("Could not reach DOKU cancellation API:", {
      requestId,
      mode: doku.isProduction ? "production" : "sandbox",
      errorType: error instanceof Error ? error.name : typeof error,
    });
    return Response.json({ error: "Layanan pembayaran tidak dapat dijangkau. Coba lagi nanti." }, { status: 502 });
  }

  const responseBody = await response.text();
  const responseClientId = response.headers.get("client-id");
  const responseRequestId = response.headers.get("request-id");
  const responseTimestamp = response.headers.get("response-timestamp");
  const responseSignature = response.headers.get("signature");
  const expectedResponseSignature = responseClientId && responseRequestId && responseTimestamp
    ? createDokuSignature({
        clientId: responseClientId,
        requestId: responseRequestId,
        timestamp: responseTimestamp,
        timestampHeader: "Response-Timestamp",
        requestTarget,
        body: responseBody,
        secretKey: doku.secretKey,
      })
    : null;
  const responseSignatureValid = expectedResponseSignature
    ? hasValidDokuSignature(expectedResponseSignature, responseSignature)
    : false;
  if (
    responseClientId !== doku.clientId ||
    responseRequestId !== requestId ||
    !expectedResponseSignature ||
    !responseSignatureValid
  ) {
    console.error("DOKU cancellation response rejected:", {
      requestId,
      mode: doku.isProduction ? "production" : "sandbox",
      status: response.status,
      responseOk: response.ok,
      responseClientIdMatches: responseClientId === doku.clientId,
      responseRequestIdMatches: responseRequestId === requestId,
      hasResponseTimestamp: Boolean(responseTimestamp),
      responseSignatureValid,
      bodyBytes: Buffer.byteLength(responseBody),
    });
    return Response.json({ error: "Respons pembatalan DOKU belum dapat diverifikasi. Periksa kembali status pembayaran." }, { status: 502 });
  }
  if (!response.ok) {
    return Response.json({
      error: "DOKU tidak dapat membatalkan pesanan. Pesanan mungkin sudah dibayar, kedaluwarsa, atau metode pembayarannya tidak mendukung pembatalan.",
    }, { status: response.status >= 400 && response.status < 500 ? 409 : 502 });
  }

  const cancelled = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM payments WHERE id = ${payment.id} FOR UPDATE`);
    const [currentPayment] = await tx.select({ status: payments.status })
      .from(payments).where(eq(payments.id, payment.id)).limit(1);
    if (!currentPayment || currentPayment.status !== "PENDING") return false;

    await tx.update(payments).set({ status: "CANCELLED" })
      .where(and(eq(payments.id, payment.id), eq(payments.status, "PENDING")));
    await tx.update(subscriptions).set({ isActive: false })
      .where(eq(subscriptions.id, payment.subscriptionId));
    await tx.insert(auditLogs).values({
      actorId: admin.id,
      action: "PAYMENT_STATUS_CHANGED",
      entity: "PAYMENT",
      entityId: payment.id,
      metadata: { from: "PENDING", to: "CANCELLED", provider: "DOKU", reason: "ADMIN_CANCELLED" },
    });
    return true;
  });

  if (!cancelled) {
    return Response.json({ error: "Status pembayaran berubah sebelum pembatalan selesai. Periksa kembali status pesanan." }, { status: 409 });
  }
  return Response.json({ status: "cancelled" });
}
