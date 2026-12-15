import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { and, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { getAccountSession } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { createDokuSignature, dokuApiBaseUrl, hasValidDokuSignature } from "@/lib/doku";
import { addPlanPeriod } from "@/lib/midtrans";
import { getDokuConfig, isDokuEnabled } from "@/lib/integration-settings";
import { db } from "@/lib/db";
import { auditLogs, payments, subscriptionPlans, subscriptions } from "@/lib/db/schema";
import { getPlanPrice } from "@/lib/plan-pricing";

const checkoutSchema = z.object({ planId: z.string().min(1).max(64) });

type DokuCheckoutResponse = {
  response?: {
    order?: { invoice_number?: unknown };
    payment?: { url?: unknown };
  };
};

function getDokuErrorCode(body: string) {
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return null;
  }
  if (!payload || typeof payload !== "object") return null;

  const root = payload as Record<string, unknown>;
  const response = root.response && typeof root.response === "object"
    ? root.response as Record<string, unknown>
    : null;
  const error = root.error && typeof root.error === "object"
    ? root.error as Record<string, unknown>
    : null;
  const code = root.error_code ?? root.code
    ?? response?.error_code ?? response?.code
    ?? error?.error_code ?? error?.code;
  if (typeof code === "string") return code.slice(0, 100);
  return typeof code === "number" && Number.isSafeInteger(code) ? code : null;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  const user = await getAccountSession();
  if (!user) {
    return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  }
  if (!(await isDokuEnabled())) {
    return Response.json({ error: "Pembayaran DOKU sedang tidak digunakan." }, { status: 409 });
  }
  const doku = await getDokuConfig();
  if (!doku.clientId || !doku.secretKey) {
    return Response.json({ error: "Pembayaran belum dikonfigurasi. Hubungi administrator." }, { status: 503 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Paket tidak valid." }, { status: 400 });
  }
  const parsed = checkoutSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: "Paket tidak valid." }, { status: 400 });
  }

  const [plan] = await db.select().from(subscriptionPlans).where(and(
    eq(subscriptionPlans.id, parsed.data.planId),
    eq(subscriptionPlans.isActive, true),
    gt(subscriptionPlans.price, 0),
  )).limit(1);
  if (!plan) {
    return Response.json({ error: "Paket tidak tersedia atau belum memiliki harga." }, { status: 404 });
  }
  if (plan.currency !== "IDR") {
    return Response.json({ error: "DOKU Checkout saat ini hanya mendukung pembayaran dalam IDR." }, { status: 400 });
  }
  if (user.email.length > 128) {
    return Response.json({ error: "Email akun terlalu panjang untuk pembayaran DOKU. Hubungi administrator." }, { status: 400 });
  }
  const { price } = getPlanPrice(plan);
  if (!Number.isSafeInteger(price) || price <= 0) {
    return Response.json({ error: "Harga paket setelah diskon tidak valid." }, { status: 400 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  if (!appUrl) {
    return Response.json({ error: "NEXT_PUBLIC_APP_URL belum dikonfigurasi." }, { status: 503 });
  }
  let origin: string;
  try {
    origin = new URL(appUrl).origin;
    if (new URL(appUrl).protocol !== "https:" && process.env.NODE_ENV === "production") {
      throw new Error("Production app URL must use HTTPS.");
    }
  } catch {
    return Response.json({ error: "NEXT_PUBLIC_APP_URL tidak valid." }, { status: 503 });
  }

  const invoiceNumber = `DK-${randomBytes(13).toString("hex")}`;
  const requestId = randomUUID();
  const requestTimestamp = new Date().toISOString();
  const requestTarget = "/checkout/v1/payment";
  const dokuApiUrl = `${dokuApiBaseUrl(doku.isProduction)}${requestTarget}`;
  const checkoutUrl = `${origin}/akun?payment=finish`;
  const customerPhone = user.whatsapp?.replace(/\D/g, "");
  const body = JSON.stringify({
    order: {
      amount: price,
      invoice_number: invoiceNumber,
      currency: "IDR",
      callback_url: checkoutUrl,
      callback_url_result: checkoutUrl,
      language: "ID",
      auto_redirect: true,
      line_items: [{
        id: plan.slug,
        name: `${plan.name} (${plan.guestLimit} tamu)`.slice(0, 255),
        quantity: 1,
        price,
      }],
    },
    payment: { payment_due_date: 60 },
    customer: {
      id: user.id,
      name: user.name.slice(0, 255),
      email: user.email,
      country: "ID",
      ...(customerPhone && customerPhone.length <= 16 ? { phone: customerPhone } : {}),
    },
    additional_info: { override_notification_url: `${origin}/api/payments/doku` },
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

  const startsAt = new Date();
  const endsAt = addPlanPeriod(startsAt, plan.interval);
  let checkout: { kind: "created"; subscriptionId: string; paymentId: string } | { kind: "reused"; redirectUrl: string };
  try {
    checkout = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT id FROM users WHERE id = ${user.id} FOR UPDATE`);

      const [activeSubscription] = await tx.select({ id: subscriptions.id }).from(subscriptions).where(and(
        eq(subscriptions.userId, user.id),
        eq(subscriptions.isActive, true),
        gt(subscriptions.endsAt, startsAt),
      )).limit(1);
      if (activeSubscription) throw new Error("ACTIVE_PLAN_EXISTS");

      const [pendingSubscription] = await tx.select({
        planId: subscriptions.planId,
        provider: payments.provider,
        checkoutUrl: payments.checkoutUrl,
      }).from(subscriptions)
        .innerJoin(payments, eq(payments.subscriptionId, subscriptions.id))
        .where(and(
          eq(subscriptions.userId, user.id),
          eq(subscriptions.isActive, false),
          inArray(payments.provider, ["DOKU", "MIDTRANS"]),
          eq(payments.status, "PENDING"),
        ))
        .orderBy(desc(subscriptions.createdAt))
        .limit(1);
      if (pendingSubscription) {
        if (pendingSubscription.planId === plan.id && pendingSubscription.checkoutUrl) {
          return { kind: "reused", redirectUrl: pendingSubscription.checkoutUrl };
        }
        throw new Error("PENDING_CHECKOUT_EXISTS");
      }

      const [created] = await tx.insert(subscriptions).values({
        userId: user.id,
        planId: plan.id,
        startsAt,
        endsAt,
        isActive: false,
      }).returning({ id: subscriptions.id });
      if (!created) throw new Error("SUBSCRIPTION_CREATION_FAILED");
      const [payment] = await tx.insert(payments).values({
        subscriptionId: created.id,
        amount: price,
        currency: plan.currency,
        status: "PENDING",
        provider: "DOKU",
        providerRef: invoiceNumber,
      }).returning({ id: payments.id });
      if (!payment) throw new Error("PAYMENT_CREATION_FAILED");
      return { kind: "created", subscriptionId: created.id, paymentId: payment.id };
    });
  } catch (error) {
    if (error instanceof Error && error.message === "ACTIVE_PLAN_EXISTS") {
      return Response.json({ error: "Akun sudah memiliki plan aktif." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "PENDING_CHECKOUT_EXISTS") {
      return Response.json({ error: "Selesaikan pembayaran tertunda sebelum memilih plan lain." }, { status: 409 });
    }
    throw error;
  }
  if (checkout.kind === "reused") {
    return Response.json({ redirectUrl: checkout.redirectUrl });
  }

  let response: Response;
  try {
    response = await fetch(dokuApiUrl, {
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
    });
  } catch (error) {
    await db.delete(subscriptions).where(eq(subscriptions.id, checkout.subscriptionId));
    console.error("Could not reach DOKU:", { requestId, url: dokuApiUrl, error });
    return Response.json({ error: "Layanan pembayaran tidak dapat dijangkau." }, { status: 502 });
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
    !response.ok ||
    responseClientId !== doku.clientId ||
    responseRequestId !== requestId ||
    !expectedResponseSignature ||
    !responseSignatureValid
  ) {
    await db.delete(subscriptions).where(eq(subscriptions.id, checkout.subscriptionId));
    console.error("DOKU Checkout response rejected:", {
      requestId,
      mode: doku.isProduction ? "production" : "sandbox",
      url: dokuApiUrl,
      status: response.status,
      responseOk: response.ok,
      responseClientIdMatches: responseClientId === doku.clientId,
      responseRequestIdMatches: responseRequestId === requestId,
      hasResponseTimestamp: Boolean(responseTimestamp),
      hasResponseSignature: Boolean(responseSignature),
      responseSignatureValid,
      errorCode: getDokuErrorCode(responseBody),
    });
    return Response.json({ error: "DOKU gagal membuat halaman pembayaran." }, { status: 502 });
  }

  let result: DokuCheckoutResponse | null = null;
  try {
    result = JSON.parse(responseBody) as DokuCheckoutResponse;
  } catch {
    result = null;
  }

  const paymentUrl = result?.response?.payment?.url;
  const responseInvoice = result?.response?.order?.invoice_number;
  let redirectUrl: string | null = null;
  let paymentUrlProtocol: string | null = null;
  let paymentUrlHostAllowed = false;
  if (typeof paymentUrl === "string" && responseInvoice === invoiceNumber) {
    try {
      const url = new URL(paymentUrl);
      paymentUrlProtocol = url.protocol;
      paymentUrlHostAllowed = url.hostname === "doku.com" || url.hostname.endsWith(".doku.com");
      if (url.protocol === "https:" && paymentUrlHostAllowed) {
        redirectUrl = url.toString();
      }
    } catch {
      redirectUrl = null;
    }
  }
  if (!redirectUrl) {
    await db.delete(subscriptions).where(eq(subscriptions.id, checkout.subscriptionId));
    console.error("DOKU returned an invalid Checkout URL:", {
      requestId,
      mode: doku.isProduction ? "production" : "sandbox",
      url: dokuApiUrl,
      status: response.status,
      hasPaymentUrl: typeof paymentUrl === "string",
      invoiceMatches: responseInvoice === invoiceNumber,
      paymentUrlProtocol,
      paymentUrlHostAllowed,
    });
    return Response.json({ error: "DOKU gagal membuat halaman pembayaran." }, { status: 502 });
  }

  await db.transaction(async (tx) => {
    await tx.update(payments).set({ checkoutUrl: redirectUrl })
      .where(eq(payments.id, checkout.paymentId));
    await tx.insert(auditLogs).values([
      {
        actorId: user.id,
        action: "CHECKOUT_CREATED",
        entity: "SUBSCRIPTION",
        entityId: checkout.subscriptionId,
        metadata: { planId: plan.id },
      },
      {
        actorId: user.id,
        action: "PAYMENT_CREATED",
        entity: "PAYMENT",
        entityId: checkout.paymentId,
        metadata: { provider: "DOKU", amount: price, currency: plan.currency, status: "PENDING" },
      },
    ]);
  });
  return Response.json({ redirectUrl });
}
