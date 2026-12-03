import { randomUUID } from "node:crypto";
import { z } from "zod";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { getAccountSession } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { addPlanPeriod, midtransAuthorization, midtransBaseUrl } from "@/lib/midtrans";
import { getMidtransConfig, isMidtransEnabled } from "@/lib/integration-settings";
import { db } from "@/lib/db";
import { auditLogs, payments, subscriptionPlans, subscriptions } from "@/lib/db/schema";
import { getPlanPrice } from "@/lib/plan-pricing";

const checkoutSchema = z.object({ planId: z.string().min(1).max(64) });

type SnapResponse = { token?: unknown; redirect_url?: unknown };

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  const user = await getAccountSession();
  if (!user) {
    return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
  }
  if (!(await isMidtransEnabled())) {
    return Response.json({ error: "Pembayaran Midtrans sedang tidak digunakan." }, { status: 409 });
  }
  const midtrans = await getMidtransConfig();
  const serverKey = midtrans.serverKey;
  if (!serverKey) {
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
    return Response.json({ error: "Plan tidak tersedia atau belum memiliki harga." }, { status: 404 });
  }
  const { price } = getPlanPrice(plan);
  if (price <= 0) {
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

  const orderId = `NW-${randomUUID()}`;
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
        checkoutUrl: payments.checkoutUrl,
      }).from(subscriptions)
        .innerJoin(payments, eq(payments.subscriptionId, subscriptions.id))
        .where(and(
          eq(subscriptions.userId, user.id),
          eq(subscriptions.isActive, false),
          eq(payments.provider, "MIDTRANS"),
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
        provider: "MIDTRANS",
        providerRef: orderId,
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
    response = await fetch(`${midtransBaseUrl(midtrans.isProduction)}/snap/v1/transactions`, {
      method: "POST",
      headers: {
        Authorization: midtransAuthorization(serverKey),
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        transaction_details: { order_id: orderId, gross_amount: price },
        item_details: [{
          id: plan.slug,
          price,
          quantity: 1,
          name: `${plan.name} (${plan.guestLimit} tamu)`.slice(0, 50),
        }],
        customer_details: {
          email: user.email,
          first_name: user.name.slice(0, 50),
        },
        callbacks: {
          finish: `${origin}/akun?payment=finish`,
          unfinish: `${origin}/akun?payment=pending`,
          error: `${origin}/akun?payment=error`,
        },
      }),
    });
  } catch (error) {
    await db.delete(subscriptions).where(eq(subscriptions.id, checkout.subscriptionId));
    console.error("Could not reach Midtrans:", error);
    return Response.json({ error: "Layanan pembayaran tidak dapat dijangkau." }, { status: 502 });
  }

  let result: SnapResponse | null = null;
  try {
    result = (await response.json()) as SnapResponse;
  } catch {
    result = null;
  }

  if (
    !response.ok ||
    typeof result?.redirect_url !== "string" ||
    typeof result.token !== "string" ||
    !result.redirect_url.startsWith("https://")
  ) {
    await db.delete(subscriptions).where(eq(subscriptions.id, checkout.subscriptionId));
    console.error("Midtrans rejected a Snap transaction with status:", response.status);
    return Response.json({ error: "Midtrans gagal membuat halaman pembayaran." }, { status: 502 });
  }

  const redirectUrl = result.redirect_url;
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
        metadata: { provider: "MIDTRANS", amount: price, currency: plan.currency, status: "PENDING" },
      },
    ]);
  });
  return Response.json({ redirectUrl });
}
