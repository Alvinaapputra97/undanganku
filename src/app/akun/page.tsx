import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import AccountDashboard from "./dashboard";
import { getAccountSession } from "@/lib/account-auth";
import { prisma } from "@/lib/prisma";
import { getPlanPrice } from "@/lib/plan-pricing";

async function AccountContent() {
  await connection();
  const user = await getAccountSession();
  if (!user) redirect("/login");

  const now = new Date();
  const [active, pending, plans, themes, invitations] = await Promise.all([
    prisma.subscription.findFirst({
      where: { userId: user.id, isActive: true, endsAt: { gt: now } },
      include: { plan: true },
      orderBy: { endsAt: "desc" },
    }),
    prisma.subscription.findMany({
      where: { userId: user.id, isActive: false, endsAt: { gt: now }, payments: { some: { status: "PENDING" } } },
      include: { plan: true, payments: { where: { status: "PENDING" }, orderBy: { createdAt: "desc" }, take: 1 } },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
    prisma.subscriptionPlan.findMany({
      where: { isActive: true, price: { gt: 0 } },
      orderBy: [{ guestLimit: "asc" }, { interval: "asc" }],
    }),
    prisma.invitationTheme.findMany({
      where: { isActive: true, deletedAt: null },
      select: { id: true, name: true, slug: true, previewUrl: true },
      orderBy: { name: "asc" },
    }),
    prisma.invitation.findMany({
      where: { ownerId: user.id, deletedAt: null },
      select: { id: true, title: true, slug: true, status: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <AccountDashboard
      email={user.email}
      activeSubscription={active ? { endsAt: active.endsAt.toISOString(), plan: active.plan } : null}
      pendingPayments={pending.flatMap((subscription) =>
        subscription.payments[0]
          ? [{ id: subscription.payments[0].id, checkoutUrl: subscription.payments[0].checkoutUrl, plan: subscription.plan }]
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
      themes={themes}
      initialInvitations={invitations}
    />
  );
}

export default function AccountPage() {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#f8f4ec] text-sm text-[#756e63]">Memuat akun...</main>}><AccountContent /></Suspense>;
}
