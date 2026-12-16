import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { and, asc, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import PackageDashboard from "./package-dashboard";
import { getAccountSession, hasExpiredAccountSubscription } from "@/lib/account-auth";
import { db } from "@/lib/db";
import { invitations as invitationTable, invitationThemes, payments, subscriptionPlans, subscriptions } from "@/lib/db/schema";
import { getPlanPrice } from "@/lib/plan-pricing";
import { isDokuEnabled } from "@/lib/integration-settings";

async function AccountContent({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string | string[] }>;
}) {
  await connection();
  const { payment } = await searchParams;
  const paymentReturn = Array.isArray(payment) ? payment.includes("finish") : payment === "finish";
  const user = await getAccountSession();
  if (!user) redirect("/login");

  const now = new Date();
  const [active, pending, plans, integrationSettings, themes, invitations, hasExpiredSubscription] = await Promise.all([
    db.query.subscriptions.findFirst({
      where: and(eq(subscriptions.userId, user.id), eq(subscriptions.isActive, true), gt(subscriptions.endsAt, now)),
      with: { plan: true },
      orderBy: [desc(subscriptions.endsAt)],
    }),
    db.query.subscriptions.findMany({
      where: and(
        eq(subscriptions.userId, user.id),
        eq(subscriptions.isActive, false),
        gt(subscriptions.endsAt, now),
        inArray(
          subscriptions.id,
          db.select({ id: payments.subscriptionId }).from(payments)
            .where(eq(payments.status, "PENDING")),
        ),
      ),
      with: {
        plan: true,
        payments: {
          where: eq(payments.status, "PENDING"),
          orderBy: [desc(payments.createdAt)],
          limit: 1,
        },
      },
      orderBy: [desc(subscriptions.createdAt)],
      limit: 3,
    }),
    db.query.subscriptionPlans.findMany({
      where: and(eq(subscriptionPlans.isActive, true), gt(subscriptionPlans.price, 0)),
      orderBy: [asc(subscriptionPlans.guestLimit), asc(subscriptionPlans.interval)],
    }),
    isDokuEnabled(),
    db.query.invitationThemes.findMany({
      where: and(eq(invitationThemes.isActive, true), isNull(invitationThemes.deletedAt)),
      columns: { id: true, name: true },
      with: { category: { columns: { name: true } } },
      orderBy: [asc(invitationThemes.name)],
    }),
    db.query.invitations.findMany({
      where: and(eq(invitationTable.ownerId, user.id), isNull(invitationTable.deletedAt)),
      columns: { id: true, title: true, slug: true, status: true },
      orderBy: [desc(invitationTable.updatedAt)],
      limit: 20,
    }),
    hasExpiredAccountSubscription(user.id),
  ]);
  if (!active && hasExpiredSubscription) redirect("/akun/langganan-berakhir");

  return (
    <PackageDashboard
      email={user.email}
      dokuEnabled={integrationSettings}
      paymentReturn={paymentReturn}
      activeSubscription={active ? { endsAt: active.endsAt.toISOString(), plan: active.plan } : null}
      themes={themes}
      invitations={invitations}
      pendingPayments={pending.flatMap((subscription) =>
        subscription.payments[0]
          ? [{
              id: subscription.payments[0].id,
              provider: subscription.payments[0].provider,
              canCancel: Boolean(subscription.payments[0].providerRequestId),
              checkoutUrl: subscription.payments[0].checkoutUrl,
              plan: subscription.plan,
            }]
          : [],
      )}
      plans={plans.map((plan) => {
        const pricing = getPlanPrice(plan, now);
        return {
          ...plan,
          effectivePrice: pricing.price,
          discountActive: pricing.discountActive,
          originalPrice: pricing.originalPrice,
          discountAmount: pricing.discountAmount,
        };
      })}
    />
  );
}

export default function AccountPage({ searchParams }: PageProps<"/akun">) {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#f8f4ec] text-sm text-[#756e63]">Memuat akun...</main>}><AccountContent searchParams={searchParams} /></Suspense>;
}
