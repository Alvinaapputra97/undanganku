ALTER TABLE "subscriptions" ADD COLUMN "invitationId" text;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "invitationTitle" text;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "invitationThemeId" text;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "public"."invitations"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_invitationThemeId_fkey" FOREIGN KEY ("invitationThemeId") REFERENCES "public"."invitation_themes"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "subscriptions_invitationId_key" ON "subscriptions" USING btree ("invitationId");