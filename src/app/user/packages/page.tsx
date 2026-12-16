import { connection } from "next/server";
import { and, asc, count, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import PackagePurchasePanel from "./package-purchase-panel";
import { getAccountSession } from "@/lib/account-auth";
import { getPlanPrice } from "@/lib/plan-pricing";
import { isDokuEnabled } from "@/lib/integration-settings";
import { db } from "@/lib/db";
import { invitationThemes, payments, subscriptionPlans, subscriptions } from "@/lib/db/schema";

export default async function CustomerPackagesPage({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string | string[]; purchaseId?: string | string[]; plan?: string | string[] }>;
}) {
  await connection();
  const user = await getAccountSession();
  if (!user) return null;
  const query = await searchParams;
  const payment = Array.isArray(query.payment) ? query.payment[0] : query.payment;
  const initialPlanId = Array.isArray(query.plan) ? query.plan[0] ?? null : query.plan ?? null;
  const purchaseId = payment === "finish"
    ? Array.isArray(query.purchaseId) ? query.purchaseId[0] ?? null : query.purchaseId ?? null
    : null;
  const now = new Date();
  const [plans, themes, [activePackageCount], dokuEnabled, [pending]] = await Promise.all([
    db.select().from(subscriptionPlans)
      .where(and(eq(subscriptionPlans.isActive, true), gt(subscriptionPlans.price, 0)))
      .orderBy(asc(subscriptionPlans.guestLimit), asc(subscriptionPlans.interval)),
    db.query.invitationThemes.findMany({
      where: and(eq(invitationThemes.isActive, true), isNull(invitationThemes.deletedAt)),
      columns: { id: true, name: true },
      with: { category: { columns: { name: true } } },
      orderBy: [asc(invitationThemes.name)],
    }),
    db.select({ value: count() }).from(subscriptions).where(and(
      eq(subscriptions.userId, user.id),
      eq(subscriptions.isActive, true),
      gt(subscriptions.endsAt, now),
    )),
    isDokuEnabled(),
    db.select({
      id: payments.id,
      planName: subscriptionPlans.name,
      checkoutUrl: payments.checkoutUrl,
      provider: payments.provider,
      providerRequestId: payments.providerRequestId,
    }).from(payments)
      .innerJoin(subscriptions, eq(subscriptions.id, payments.subscriptionId))
      .innerJoin(subscriptionPlans, eq(subscriptionPlans.id, subscriptions.planId))
      .where(and(
        eq(subscriptions.userId, user.id),
        eq(payments.status, "PENDING"),
        inArray(payments.provider, ["DOKU", "MIDTRANS"]),
      ))
      .orderBy(desc(payments.createdAt))
      .limit(1),
  ]);
  const planOptions = plans.map((plan) => {
    const pricing = getPlanPrice(plan, now);
    return {
      id: plan.id,
      name: plan.name,
      description: plan.description,
      price: plan.price,
      effectivePrice: pricing.price,
      originalPrice: pricing.originalPrice,
      discountAmount: pricing.discountAmount,
      discountActive: pricing.discountActive,
      currency: plan.currency,
      interval: plan.interval,
      guestLimit: plan.guestLimit,
      invitationLimit: plan.invitationLimit,
      designType: plan.designType,
    };
  });

  return (
    <div>
      <header className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9b4e3f]">Paket dan tagihan</p>
        <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Beli Paket Baru</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#756e63]">
          Setiap pembelian paket membuat satu undangan. Kamu bisa membeli paket baru meskipun paket lain masih aktif.
        </p>
      </header>
      <PackagePurchasePanel
        plans={planOptions}
        themes={themes.map((theme) => ({ id: theme.id, name: theme.name, categoryName: theme.category.name }))}
        dokuEnabled={dokuEnabled}
        activePackageCount={activePackageCount?.value ?? 0}
        pendingCheckout={pending ? { ...pending, canCancel: Boolean(pending.providerRequestId) } : null}
        purchaseId={purchaseId}
        initialPlanId={initialPlanId}
      />
    </div>
  );
}
