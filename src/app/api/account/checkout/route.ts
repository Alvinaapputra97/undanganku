import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getAccountSession } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { addPlanPeriod, midtransAuthorization, midtransBaseUrl } from "@/lib/midtrans";
import { prisma } from "@/lib/prisma";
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
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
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

  const plan = await prisma.subscriptionPlan.findFirst({
    where: { id: parsed.data.planId, isActive: true, price: { gt: 0 } },
  });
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
    checkout = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${user.id} FOR UPDATE`;

      const activeSubscription = await tx.subscription.findFirst({
        where: { userId: user.id, isActive: true, endsAt: { gt: startsAt } },
        select: { id: true },
      });
      if (activeSubscription) throw new Error("ACTIVE_PLAN_EXISTS");

      const pendingSubscription = await tx.subscription.findFirst({
        where: {
          userId: user.id,
          isActive: false,
          payments: { some: { provider: "MIDTRANS", status: "PENDING" } },
        },
        include: {
          plan: { select: { id: true } },
          payments: { where: { provider: "MIDTRANS", status: "PENDING" }, select: { checkoutUrl: true }, take: 1 },
        },
        orderBy: { createdAt: "desc" },
      });
      if (pendingSubscription) {
        if (pendingSubscription.plan.id === plan.id && pendingSubscription.payments[0]?.checkoutUrl) {
          return { kind: "reused", redirectUrl: pendingSubscription.payments[0].checkoutUrl };
        }
        throw new Error("PENDING_CHECKOUT_EXISTS");
      }

      const created = await tx.subscription.create({
        data: {
          userId: user.id,
          planId: plan.id,
          startsAt,
          endsAt,
          isActive: false,
          payments: {
            create: {
              amount: price,
              currency: plan.currency,
              status: "PENDING",
              provider: "MIDTRANS",
              providerRef: orderId,
            },
          },
        },
        include: { payments: { select: { id: true } } },
      });
      return { kind: "created", subscriptionId: created.id, paymentId: created.payments[0].id };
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
    response = await fetch(`${midtransBaseUrl()}/snap/v1/transactions`, {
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
    await prisma.subscription.delete({ where: { id: checkout.subscriptionId } });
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
    await prisma.subscription.delete({ where: { id: checkout.subscriptionId } });
    console.error("Midtrans rejected a Snap transaction with status:", response.status);
    return Response.json({ error: "Midtrans gagal membuat halaman pembayaran." }, { status: 502 });
  }

  await prisma.payment.update({
    where: { id: checkout.paymentId },
    data: { checkoutUrl: result.redirect_url },
  });
  return Response.json({ redirectUrl: result.redirect_url });
}
