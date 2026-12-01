import { randomUUID } from "node:crypto";
import { z } from "zod";
import { and, count, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { getAccountSession } from "@/lib/account-auth";
import { isSameOrigin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { invitationThemes, invitations, subscriptionPlans, subscriptions } from "@/lib/db/schema";

const invitationSchema = z.object({
  title: z.string().trim().min(2).max(120),
  themeId: z.string().min(1).max(64),
});

function slugify(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  const user = await getAccountSession();
  if (!user) return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Data undangan tidak valid." }, { status: 400 });
  }
  const parsed = invitationSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Data undangan tidak valid." }, { status: 400 });
  }

  const [theme] = await db.select({ id: invitationThemes.id }).from(invitationThemes).where(and(
    eq(invitationThemes.id, parsed.data.themeId),
    eq(invitationThemes.isActive, true),
    isNull(invitationThemes.deletedAt),
  )).limit(1);
  if (!theme) return Response.json({ error: "Tema tidak tersedia." }, { status: 404 });

  const baseSlug = slugify(parsed.data.title);
  if (!baseSlug) return Response.json({ error: "Nama undangan tidak valid." }, { status: 400 });

  try {
    const invitation = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT id FROM users WHERE id = ${user.id} FOR UPDATE`);
      const [activeSubscription] = await tx.select({
        interval: subscriptionPlans.interval,
        invitationLimit: subscriptionPlans.invitationLimit,
      }).from(subscriptions)
        .innerJoin(subscriptionPlans, eq(subscriptions.planId, subscriptionPlans.id))
        .where(and(
          eq(subscriptions.userId, user.id),
          eq(subscriptions.isActive, true),
          gt(subscriptions.endsAt, new Date()),
        ))
        .orderBy(desc(subscriptions.endsAt))
        .limit(1);
      if (!activeSubscription) throw new Error("ACTIVE_SUBSCRIPTION_REQUIRED");

      const [countResult] = await tx.select({ count: count() }).from(invitations).where(and(
        eq(invitations.ownerId, user.id), isNull(invitations.deletedAt),
      ));
      const invitationLimit = activeSubscription.interval === "MONTH"
        ? 1
        : activeSubscription.invitationLimit;
      if (invitationLimit !== null && countResult.count >= invitationLimit) {
        throw new Error(activeSubscription.interval === "MONTH"
          ? "MONTHLY_INVITATION_LIMIT_REACHED"
          : "YEARLY_INVITATION_LIMIT_REACHED");
      }

      const [created] = await tx.insert(invitations).values({
        ownerId: user.id,
        title: parsed.data.title,
        slug: `${baseSlug}-${randomUUID().slice(0, 8)}`,
        themeId: theme.id,
      }).returning({
        id: invitations.id,
        title: invitations.title,
        slug: invitations.slug,
        status: invitations.status,
      });
      if (!created) throw new Error("Invitation was not created.");
      return created;
    });
    return Response.json({ invitation }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "ACTIVE_SUBSCRIPTION_REQUIRED") {
      return Response.json({ error: "Pilih dan selesaikan pembayaran paket terlebih dahulu." }, { status: 402 });
    }
    if (error instanceof Error && error.message === "MONTHLY_INVITATION_LIMIT_REACHED") {
      return Response.json({
        error: "Paket bulanan hanya mencakup 1 undangan. Upgrade ke paket tahunan untuk membuat beberapa undangan.",
      }, { status: 409 });
    }
    if (error instanceof Error && error.message === "YEARLY_INVITATION_LIMIT_REACHED") {
      return Response.json({
        error: "Batas undangan paket tahunan sudah tercapai. Hapus undangan yang tidak digunakan atau hubungi admin untuk menyesuaikan paket.",
      }, { status: 409 });
    }
    console.error("Could not create customer invitation:", error);
    return Response.json({ error: "Undangan gagal disimpan." }, { status: 500 });
  }
}
