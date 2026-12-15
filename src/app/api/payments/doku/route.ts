import { z } from "zod";
import { createDokuSignature, hasValidDokuSignature } from "@/lib/doku";
import { getDokuConfig } from "@/lib/integration-settings";
import { applyDokuPaymentStatus } from "@/lib/doku-payment-status";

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

export async function POST(request: Request) {
  const clientId = request.headers.get("client-id");
  const requestId = request.headers.get("request-id");
  const requestTimestamp = request.headers.get("request-timestamp");
  const suppliedSignature = request.headers.get("signature");
  console.info("DOKU notification received:", {
    requestId: requestId?.slice(0, 128) ?? null,
    hasClientId: Boolean(clientId),
    hasRequestTimestamp: Boolean(requestTimestamp),
    hasSignature: Boolean(suppliedSignature),
  });

  const doku = await getDokuConfig();
  if (!doku.clientId || !doku.secretKey) {
    console.error("DOKU notification rejected: credentials are not configured.");
    return Response.json({ error: "Payment notification is not configured." }, { status: 503 });
  }

  if (
    clientId !== doku.clientId ||
    !requestId ||
    requestId.length > 128 ||
    !requestTimestamp ||
    !suppliedSignature
  ) {
    console.warn("DOKU notification rejected: invalid request headers.", {
      requestId: requestId?.slice(0, 128) ?? null,
      clientIdMatches: clientId === doku.clientId,
      hasRequestTimestamp: Boolean(requestTimestamp),
      hasSignature: Boolean(suppliedSignature),
    });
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
    console.warn("DOKU notification rejected: signature mismatch.", { requestId });
    return Response.json({ error: "Invalid notification signature." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    console.warn("DOKU notification rejected: invalid JSON.", { requestId });
    return Response.json({ error: "Invalid notification." }, { status: 400 });
  }
  const parsed = notificationSchema.safeParse(payload);
  if (!parsed.success) {
    console.warn("DOKU notification rejected: invalid payload shape.", {
      requestId,
      issues: parsed.error.issues.map(({ code, path }) => ({ code, path })),
    });
    return Response.json({ error: "Invalid notification." }, { status: 400 });
  }

  const notification = parsed.data;
  const status = await applyDokuPaymentStatus({
    invoiceNumber: notification.order.invoice_number,
    amount: notification.order.amount,
    transactionStatus: notification.transaction.status,
    orderStatus: notification.order.status,
  });
  if (status === "not_found") {
    console.warn("DOKU notification invoice not found.", {
      requestId,
      invoiceNumber: notification.order.invoice_number,
    });
    return Response.json({ error: "Order not found." }, { status: 404 });
  }
  if (status === "amount_mismatch") {
    console.error("DOKU notification amount mismatch.", {
      requestId,
      invoiceNumber: notification.order.invoice_number,
    });
    return Response.json({ error: "Amount mismatch." }, { status: 400 });
  }

  console.info("DOKU notification processed:", {
    requestId,
    invoiceNumber: notification.order.invoice_number,
    status,
  });
  return Response.json({ ok: true, status });
}
