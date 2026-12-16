import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { getAdminSession, isSameOrigin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import {
  auditLogs,
  contactMessages,
  emailLoginCodes,
  emailRegistrationCodes,
  guests,
  invitationGuestbookEntries,
  invitations,
  payments,
  passwordResetTokens,
  rsvps,
  sessions,
  subscriptions,
  users,
  verificationTokens,
  invitationThemes,
} from "@/lib/db/schema";

const entities = [
  "payment",
  "subscription",
  "customer",
  "invitation",
  "guest",
  "guestbook-entry",
  "rsvp",
  "contact-message",
  "theme",
] as const;

const paramsSchema = z.object({
  entity: z.enum(entities),
  id: z.string().min(1).max(64),
});

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ entity: string; id: string }> },
) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 403 });
  }
  const admin = await getAdminSession();
  if (!admin) {
    return Response.json({ error: "Silakan login sebagai admin." }, { status: 401 });
  }

  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) {
    return Response.json({ error: "Jenis data tidak didukung." }, { status: 404 });
  }
  const { entity, id } = parsed.data;

  try {
    const deleted = await db.transaction(async (tx) => {
      switch (entity) {
        case "payment": {
          const [payment] = await tx.select({
            id: payments.id,
            status: payments.status,
            provider: payments.provider,
            amount: payments.amount,
          }).from(payments).where(eq(payments.id, id)).limit(1);
          if (!payment) return false;
          await tx.delete(payments).where(eq(payments.id, id));
          await tx.insert(auditLogs).values({
            actorId: admin.id,
            action: "DELETE",
            entity: "PAYMENT",
            entityId: id,
            metadata: { status: payment.status, provider: payment.provider, amount: payment.amount },
          });
          return true;
        }
        case "subscription": {
          const [subscription] = await tx.select({ id: subscriptions.id })
            .from(subscriptions).where(eq(subscriptions.id, id)).limit(1);
          if (!subscription) return false;
          const [paymentCount] = await tx.select({ value: count() })
            .from(payments).where(eq(payments.subscriptionId, id));
          await tx.delete(subscriptions).where(eq(subscriptions.id, id));
          await tx.insert(auditLogs).values({
            actorId: admin.id,
            action: "DELETE",
            entity: "SUBSCRIPTION",
            entityId: id,
            metadata: { deletedPaymentCount: paymentCount.value },
          });
          return true;
        }
        case "customer": {
          const [customer] = await tx.select({ id: users.id, email: users.email })
            .from(users).where(and(eq(users.id, id), eq(users.role, "CUSTOMER"))).limit(1);
          if (!customer) return false;
          const [invitationCount] = await tx.select({ value: count() })
            .from(invitations).where(eq(invitations.ownerId, id));
          const [subscriptionCount] = await tx.select({ value: count() })
            .from(subscriptions).where(eq(subscriptions.userId, id));
          await tx.delete(sessions).where(eq(sessions.userId, id));
          await tx.delete(emailLoginCodes).where(eq(emailLoginCodes.email, customer.email));
          await tx.delete(emailRegistrationCodes).where(eq(emailRegistrationCodes.email, customer.email));
          await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.email, customer.email));
          await tx.delete(verificationTokens).where(eq(verificationTokens.identifier, customer.email));
          await tx.delete(users).where(and(eq(users.id, id), eq(users.role, "CUSTOMER")));
          await tx.insert(auditLogs).values({
            actorId: admin.id,
            action: "DELETE",
            entity: "CUSTOMER",
            entityId: id,
            metadata: {
              email: customer.email,
              deletedInvitationCount: invitationCount.value,
              deletedSubscriptionCount: subscriptionCount.value,
            },
          });
          return true;
        }
        case "invitation": {
          const [invitation] = await tx.select({
            id: invitations.id,
            title: invitations.title,
          }).from(invitations).where(eq(invitations.id, id)).limit(1);
          if (!invitation) return false;
          await tx.delete(invitations).where(eq(invitations.id, id));
          await tx.insert(auditLogs).values({
            actorId: admin.id,
            action: "DELETE",
            entity: "INVITATION",
            entityId: id,
            metadata: { title: invitation.title },
          });
          return true;
        }
        case "guest": {
          const [guest] = await tx.select({
            id: guests.id,
            name: guests.name,
            invitationId: guests.invitationId,
          }).from(guests).where(eq(guests.id, id)).limit(1);
          if (!guest) return false;
          await tx.delete(guests).where(eq(guests.id, id));
          await tx.insert(auditLogs).values({
            actorId: admin.id,
            action: "DELETE",
            entity: "GUEST",
            entityId: id,
            metadata: { name: guest.name, invitationId: guest.invitationId },
          });
          return true;
        }
        case "guestbook-entry": {
          const [entry] = await tx.select({
            id: invitationGuestbookEntries.id,
            invitationId: invitationGuestbookEntries.invitationId,
          }).from(invitationGuestbookEntries).where(eq(invitationGuestbookEntries.id, id)).limit(1);
          if (!entry) return false;
          await tx.delete(invitationGuestbookEntries).where(eq(invitationGuestbookEntries.id, id));
          await tx.insert(auditLogs).values({
            actorId: admin.id,
            action: "DELETE",
            entity: "GUESTBOOK_ENTRY",
            entityId: id,
            metadata: { invitationId: entry.invitationId },
          });
          return true;
        }
        case "rsvp": {
          const [rsvp] = await tx.select({
            id: rsvps.id,
            invitationId: rsvps.invitationId,
          }).from(rsvps).where(eq(rsvps.id, id)).limit(1);
          if (!rsvp) return false;
          await tx.delete(rsvps).where(eq(rsvps.id, id));
          await tx.insert(auditLogs).values({
            actorId: admin.id,
            action: "DELETE",
            entity: "RSVP",
            entityId: id,
            metadata: { invitationId: rsvp.invitationId },
          });
          return true;
        }
        case "contact-message": {
          const [message] = await tx.select({
            id: contactMessages.id,
            email: contactMessages.email,
          }).from(contactMessages).where(eq(contactMessages.id, id)).limit(1);
          if (!message) return false;
          await tx.delete(contactMessages).where(eq(contactMessages.id, id));
          await tx.insert(auditLogs).values({
            actorId: admin.id,
            action: "DELETE",
            entity: "CONTACT_MESSAGE",
            entityId: id,
            metadata: { email: message.email },
          });
          return true;
        }
        case "theme": {
          const [theme] = await tx.select({
            id: invitationThemes.id,
            name: invitationThemes.name,
          }).from(invitationThemes).where(eq(invitationThemes.id, id)).limit(1);
          if (!theme) return false;
          await tx.delete(invitationThemes).where(eq(invitationThemes.id, id));
          await tx.insert(auditLogs).values({
            actorId: admin.id,
            action: "DELETE",
            entity: "THEME",
            entityId: id,
            metadata: { name: theme.name },
          });
          return true;
        }
      }
    });

    if (!deleted) {
      return Response.json({ error: "Data tidak ditemukan." }, { status: 404 });
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error(`Could not delete admin ${entity}:`, error);
    return Response.json({ error: "Data gagal dihapus." }, { status: 500 });
  }
}
