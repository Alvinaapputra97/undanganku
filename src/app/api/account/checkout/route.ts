import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { and, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { getAccountSession } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { createDokuSignature, dokuApiBaseUrl, hasValidDokuSignature } from "@/lib/doku";
import { addPlanPeriod } from "@/lib/midtrans";
import { getDokuConfig, isDokuEnabled } from "@/lib/integration-settings";
import { db } from "@/lib/db";
import { auditLogs, invitationThemes, payments, subscriptionPlans, subscriptions } from "@/lib/db/schema";
import { getPlanPrice } from "@/lib/plan-pricing";
import { getInvitationSlugBase } from "@/lib/invitation-slug";

const checkoutSchema = z.object({
  planId: z.string().min(1).max(64),
  invitationTitle: z.string().trim().min(2).max(120).optional(),
  themeId: z.string().min(1).max(64).optional(),
}).strict().refine((value) => Boolean(value.invitationTitle) === Boolean(value.themeId), {
  message: "Nama undangan dan tema harus diisi bersama.",
});

type DokuCheckoutResponse = {
  response?: {
    order?: { invoice_number?: unknown };
    payment?: { url?: unknown };
  };
};

function redact(text: string, clientId: string, secretKey: string) {
  return [clientId, secretKey]
    .filter(Boolean)
    .reduce((safe, credential) => safe.split(credential).join("[redacted]"), text)
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[redacted-email]")
    .replace(/\+?\d[\d\s().-]{7,}\d/g, "[redacted-number]")
    .replace(/\bBearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/https?:\/\/\S+/gi, "[redacted-url]")
    .replace(/\s+/g, " ")
    .slice(0, 300);
}

function getDokuErrorSummary(body: string, clientId: string, secretKey: string) {
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return {
      format: "text",
      bytes: Buffer.byteLength(body),
      hasBody: body.trim().length > 0,
    };
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return {
      format: Array.isArray(payload) ? "json-array" : "json",
      bytes: Buffer.byteLength(body),
      hasBody: body.trim().length > 0,
    };
  }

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
  const message = [
    root.message,
    root.error_message,
    response?.message,
    error?.message,
    error?.description,
    typeof root.error === "string" ? root.error : null,
  ].find((value): value is string => typeof value === "string");

  return {
    format: "json",
    bytes: Buffer.byteLength(body),
    keys: Object.keys(root).slice(0, 20).map((key) => key.slice(0, 50)),
    errorCode: typeof code === "string"
      ? code.slice(0, 100)
      : typeof code === "number" && Number.isSafeInteger(code) ? code : null,
    errorMessage: message ? redact(message, clientId, secretKey) : null,
  };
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
  if (parsed.data.invitationTitle && !getInvitationSlugBase(parsed.data.invitationTitle)) {
    return Response.json({ error: "Nama undangan tidak valid." }, { status: 400 });
  }

  const [plan] = await db.select().from(subscriptionPlans).where(and(
    eq(subscriptionPlans.id, parsed.data.planId),
    eq(subscriptionPlans.isActive, true),
    gt(subscriptionPlans.price, 0),
  )).limit(1);
  if (!plan) {
    return Response.json({ error: "Paket tidak tersedia atau belum memiliki harga." }, { status: 404 });
  }
  if (parsed.data.themeId) {
    const [theme] = await db.select({ id: invitationThemes.id }).from(invitationThemes).where(and(
      eq(invitationThemes.id, parsed.data.themeId),
      eq(invitationThemes.isActive, true),
      isNull(invitationThemes.deletedAt),
    )).limit(1);
    if (!theme) return Response.json({ error: "Tema tidak tersedia." }, { status: 404 });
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
    const parsedAppUrl = new URL(appUrl);
    origin = parsedAppUrl.origin;
    if (parsedAppUrl.protocol !== "https:" && process.env.NODE_ENV === "production") {
      throw new Error("Production app URL must use HTTPS.");
    }
    // DOKU tidak bisa memanggil localhost. Beri peringatan saat development.
    if (["localhost", "127.0.0.1", "0.0.0.0"].includes(parsedAppUrl.hostname)) {
      console.warn(
        "NEXT_PUBLIC_APP_URL menunjuk ke localhost. Callback/notification DOKU tidak akan bisa menjangkau app. " +
        "Gunakan tunnel HTTPS (ngrok/cloudflared) untuk testing.",
      );
    }
  } catch {
    return Response.json({ error: "NEXT_PUBLIC_APP_URL tidak valid." }, { status: 503 });
  }

  const invoiceNumber = `DK-${randomBytes(13).toString("hex")}`;
  const requestId = randomUUID();
  // FIX: DOKU meminta ISO8601 UTC TANPA milidetik, contoh: 2026-12-15T10:00:00Z
  const requestTimestamp = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const requestTarget = "/checkout/v1/payment";
  const dokuApiUrl = `${dokuApiBaseUrl(doku.isProduction)}${requestTarget}`;
  const subscriptionId = randomUUID();
  const callbackUrl = parsed.data.invitationTitle
    ? `${origin}/user/packages?payment=finish&purchaseId=${encodeURIComponent(subscriptionId)}`
    : `${origin}/akun?payment=finish`;
  const customerPhone = user.whatsapp?.replace(/\D/g, "");
  const body = JSON.stringify({
    order: {
      amount: price,
      invoice_number: invoiceNumber,
      currency: "IDR",
      callback_url: callbackUrl,
      // callback_url_result dihapus: tidak ada di semua versi API Checkout dan
      // bisa memicu error di sandbox. Tambahkan lagi hanya jika dokumentasi DOKU
      // akun kamu memintanya.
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
  let checkout:
    | { kind: "created"; subscriptionId: string; paymentId: string }
    | { kind: "reused"; subscriptionId: string; redirectUrl: string };
  try {
    checkout = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT id FROM users WHERE id = ${user.id} FOR UPDATE`);

      const [pendingSubscription] = await tx.select({
        id: subscriptions.id,
        planId: subscriptions.planId,
        invitationTitle: subscriptions.invitationTitle,
        invitationThemeId: subscriptions.invitationThemeId,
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
        if (
          pendingSubscription.planId === plan.id &&
          pendingSubscription.invitationTitle === (parsed.data.invitationTitle ?? null) &&
          pendingSubscription.invitationThemeId === (parsed.data.themeId ?? null) &&
          pendingSubscription.checkoutUrl
        ) {
          return {
            kind: "reused",
            subscriptionId: pendingSubscription.id,
            redirectUrl: pendingSubscription.checkoutUrl,
          };
        }
        throw new Error("PENDING_CHECKOUT_EXISTS");
      }

      const [created] = await tx.insert(subscriptions).values({
        id: subscriptionId,
        userId: user.id,
        planId: plan.id,
        invitationTitle: parsed.data.invitationTitle ?? null,
        invitationThemeId: parsed.data.themeId ?? null,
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
        providerRequestId: requestId,
      }).returning({ id: payments.id });
      if (!payment) throw new Error("PAYMENT_CREATION_FAILED");
      return { kind: "created", subscriptionId: created.id, paymentId: payment.id };
    });
  } catch (error) {
    if (error instanceof Error && error.message === "PENDING_CHECKOUT_EXISTS") {
      return Response.json({ error: "Selesaikan pembayaran tertunda sebelum membuat pesanan paket lain." }, { status: 409 });
    }
    console.error("Could not create package checkout order:", error);
    return Response.json({
      error: "Pesanan paket gagal dibuat. Pastikan pembaruan database sudah diterapkan, lalu coba lagi.",
    }, { status: 500 });
  }
  if (checkout.kind === "reused") {
    return Response.json({ redirectUrl: checkout.redirectUrl, subscriptionId: checkout.subscriptionId });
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
      requestTimestamp,
      status: response.status,
      responseOk: response.ok,
      responseClientIdMatches: responseClientId === doku.clientId,
      responseRequestIdMatches: responseRequestId === requestId,
      hasResponseTimestamp: Boolean(responseTimestamp),
      hasResponseSignature: Boolean(responseSignature),
      responseSignatureValid,
      headers: {
        contentType: response.headers.get("content-type"),
        contentLength: response.headers.get("content-length"),
        names: Array.from(response.headers.keys()).sort(),
        hasClientId: Boolean(responseClientId),
        hasRequestId: Boolean(responseRequestId),
        hasResponseTimestamp: Boolean(responseTimestamp),
        hasSignature: Boolean(responseSignature),
      },
      body: getDokuErrorSummary(responseBody, doku.clientId, doku.secretKey),
      // Hanya di sandbox: tampilkan potongan body mentah (sudah di-redact) untuk debugging.
      // Hapus setelah masalah ketemu.
      ...(!doku.isProduction
        ? { rawBodyPreview: redact(responseBody, doku.clientId, doku.secretKey) }
        : {}),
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
  return Response.json({ redirectUrl, subscriptionId: checkout.subscriptionId });
}