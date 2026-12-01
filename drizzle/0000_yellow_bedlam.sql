CREATE TYPE "public"."InvitationStatus" AS ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED');--> statement-breakpoint
CREATE TYPE "public"."PaymentStatus" AS ENUM('PENDING', 'PAID', 'FAILED', 'REFUNDED');--> statement-breakpoint
CREATE TYPE "public"."RsvpStatus" AS ENUM('PENDING', 'ATTENDING', 'NOT_ATTENDING');--> statement-breakpoint
CREATE TYPE "public"."UserRole" AS ENUM('CUSTOMER', 'ADMIN');--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"type" text NOT NULL,
	"provider" text NOT NULL,
	"providerAccountId" text NOT NULL,
	"refreshToken" text,
	"accessToken" text,
	"expiresAt" integer,
	"tokenType" text,
	"scope" text,
	"idToken" text,
	"sessionState" text,
	CONSTRAINT "accounts_provider_providerAccountId_key" UNIQUE("provider","providerAccountId")
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"actorId" text,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"entityId" text,
	"metadata" jsonb,
	"ipAddress" text,
	"userAgent" text,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_login_codes" (
	"email" text PRIMARY KEY NOT NULL,
	"codeHash" text NOT NULL,
	"expiresAt" timestamp (3) NOT NULL,
	"resendAfter" timestamp (3) NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_registration_codes" (
	"email" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"passwordHash" text NOT NULL,
	"codeHash" text NOT NULL,
	"expiresAt" timestamp (3) NOT NULL,
	"resendAfter" timestamp (3) NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guest_check_ins" (
	"id" text PRIMARY KEY NOT NULL,
	"guestId" text NOT NULL,
	"attendeeCount" integer DEFAULT 1 NOT NULL,
	"checkedInAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "guest_check_ins_guestId_key" UNIQUE("guestId")
);
--> statement-breakpoint
CREATE TABLE "guest_visits" (
	"id" text PRIMARY KEY NOT NULL,
	"guestId" text,
	"ipHash" text,
	"userAgent" text,
	"openedAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guests" (
	"id" text PRIMARY KEY NOT NULL,
	"invitationId" text NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"token" text NOT NULL,
	"maxCompanions" integer DEFAULT 2 NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"deletedAt" timestamp (3),
	CONSTRAINT "guests_token_key" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "integration_settings" (
	"id" text PRIMARY KEY DEFAULT 'global' NOT NULL,
	"smtpManaged" boolean DEFAULT false NOT NULL,
	"smtpHost" text,
	"smtpPort" integer,
	"smtpSecure" boolean,
	"smtpUser" text,
	"smtpPasswordEncrypted" text,
	"authEmailFrom" text,
	"midtransEnabled" boolean DEFAULT true NOT NULL,
	"midtransManaged" boolean DEFAULT false NOT NULL,
	"midtransServerKeyEncrypted" text,
	"midtransClientKeyEncrypted" text,
	"midtransIsProduction" boolean,
	"cloudinaryManaged" boolean DEFAULT false NOT NULL,
	"cloudinaryCloudName" text,
	"cloudinaryApiKeyEncrypted" text,
	"cloudinaryApiSecretEncrypted" text,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invitation_events" (
	"id" text PRIMARY KEY NOT NULL,
	"invitationId" text NOT NULL,
	"name" text NOT NULL,
	"startsAt" timestamp (3) NOT NULL,
	"endsAt" timestamp (3),
	"venueName" text,
	"address" text,
	"mapsUrl" text,
	"sortOrder" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invitation_guestbook_entries" (
	"id" text PRIMARY KEY NOT NULL,
	"invitationId" text NOT NULL,
	"name" text NOT NULL,
	"address" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invitation_music" (
	"invitationId" text NOT NULL,
	"musicId" text NOT NULL,
	"volume" integer DEFAULT 50 NOT NULL,
	"autoplay" boolean DEFAULT false NOT NULL,
	"loop" boolean DEFAULT true NOT NULL,
	CONSTRAINT "invitation_music_pkey" PRIMARY KEY("invitationId","musicId")
);
--> statement-breakpoint
CREATE TABLE "invitation_photos" (
	"id" text PRIMARY KEY NOT NULL,
	"invitationId" text NOT NULL,
	"url" text NOT NULL,
	"publicId" text,
	"kind" text NOT NULL,
	"altText" text,
	"sortOrder" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invitation_stories" (
	"id" text PRIMARY KEY NOT NULL,
	"invitationId" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"date" timestamp (3),
	"sortOrder" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invitation_themes" (
	"id" text PRIMARY KEY NOT NULL,
	"categoryId" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"primaryColor" text NOT NULL,
	"secondaryColor" text,
	"fontFamily" text,
	"isActive" boolean DEFAULT true NOT NULL,
	"previewUrl" text,
	"config" jsonb NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"deletedAt" timestamp (3),
	CONSTRAINT "invitation_themes_slug_key" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "invitations" (
	"id" text PRIMARY KEY NOT NULL,
	"ownerId" text NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"status" "InvitationStatus" DEFAULT 'DRAFT' NOT NULL,
	"brideName" text,
	"brideNickname" text,
	"groomName" text,
	"groomNickname" text,
	"brideFather" text,
	"brideMother" text,
	"groomFather" text,
	"groomMother" text,
	"coverPhotoUrl" text,
	"openingMessage" text,
	"musicUrl" text,
	"couplePhotoUrl" text,
	"loveStory" text,
	"description" text,
	"dressCode" text,
	"rsvpEnabled" boolean DEFAULT true NOT NULL,
	"wishesEnabled" boolean DEFAULT true NOT NULL,
	"walletEnabled" boolean DEFAULT false NOT NULL,
	"maxGuests" integer DEFAULT 2 NOT NULL,
	"publishedAt" timestamp (3),
	"themeId" text,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"deletedAt" timestamp (3),
	CONSTRAINT "invitations_slug_key" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "music_library" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"artist" text,
	"category" text NOT NULL,
	"audioUrl" text NOT NULL,
	"coverUrl" text,
	"isLicensed" boolean DEFAULT false NOT NULL,
	"isActive" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"deletedAt" timestamp (3)
);
--> statement-breakpoint
CREATE TABLE "password_reset_tokens" (
	"email" text PRIMARY KEY NOT NULL,
	"tokenHash" text NOT NULL,
	"expiresAt" timestamp (3) NOT NULL,
	"resendAfter" timestamp (3) NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" text PRIMARY KEY NOT NULL,
	"subscriptionId" text NOT NULL,
	"amount" integer NOT NULL,
	"currency" text DEFAULT 'IDR' NOT NULL,
	"status" "PaymentStatus" DEFAULT 'PENDING' NOT NULL,
	"provider" text,
	"providerRef" text,
	"checkoutUrl" text,
	"paidAt" timestamp (3),
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rsvps" (
	"id" text PRIMARY KEY NOT NULL,
	"guestId" text,
	"invitationId" text,
	"guestName" text,
	"message" text,
	"isApproved" boolean DEFAULT true NOT NULL,
	"status" "RsvpStatus" DEFAULT 'PENDING' NOT NULL,
	"companionCount" integer DEFAULT 0 NOT NULL,
	"note" text,
	"confirmedAt" timestamp (3),
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	CONSTRAINT "rsvps_guestId_key" UNIQUE("guestId")
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"sessionToken" text NOT NULL,
	"userId" text NOT NULL,
	"expires" timestamp (3) NOT NULL,
	CONSTRAINT "sessions_sessionToken_key" UNIQUE("sessionToken")
);
--> statement-breakpoint
CREATE TABLE "subscription_plans" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"price" integer NOT NULL,
	"currency" text DEFAULT 'IDR' NOT NULL,
	"interval" text DEFAULT 'MONTH' NOT NULL,
	"guestLimit" integer DEFAULT 100 NOT NULL,
	"invitationLimit" integer,
	"discountType" text,
	"discountValue" integer,
	"discountStartsAt" timestamp (3),
	"discountEndsAt" timestamp (3),
	"isActive" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	CONSTRAINT "subscription_plans_name_key" UNIQUE("name"),
	CONSTRAINT "subscription_plans_slug_key" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"planId" text NOT NULL,
	"startsAt" timestamp (3) NOT NULL,
	"endsAt" timestamp (3) NOT NULL,
	"isActive" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "theme_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"sortOrder" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	CONSTRAINT "theme_categories_name_key" UNIQUE("name"),
	CONSTRAINT "theme_categories_slug_key" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"emailVerified" timestamp (3),
	"passwordHash" text,
	"whatsapp" text,
	"image" text,
	"role" "UserRole" DEFAULT 'CUSTOMER' NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	"deletedAt" timestamp (3),
	CONSTRAINT "users_email_key" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification_tokens" (
	"identifier" text NOT NULL,
	"token" text NOT NULL,
	"expires" timestamp (3) NOT NULL,
	CONSTRAINT "verification_tokens_token_key" UNIQUE("token"),
	CONSTRAINT "verification_tokens_identifier_token_key" UNIQUE("identifier","token")
);
--> statement-breakpoint
CREATE TABLE "wedding_gifts" (
	"id" text PRIMARY KEY NOT NULL,
	"invitationId" text NOT NULL,
	"bankName" text,
	"accountName" text,
	"accountNumber" text,
	"shippingAddress" text,
	"sortOrder" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wishes" (
	"id" text PRIMARY KEY NOT NULL,
	"invitationId" text NOT NULL,
	"name" text NOT NULL,
	"message" text NOT NULL,
	"attendance" "RsvpStatus" DEFAULT 'PENDING' NOT NULL,
	"isApproved" boolean DEFAULT false NOT NULL,
	"isHidden" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "guest_check_ins" ADD CONSTRAINT "guest_check_ins_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "public"."guests"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "guest_visits" ADD CONSTRAINT "guest_visits_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "public"."guests"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "guests" ADD CONSTRAINT "guests_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "public"."invitations"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "invitation_events" ADD CONSTRAINT "invitation_events_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "public"."invitations"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "invitation_guestbook_entries" ADD CONSTRAINT "invitation_guestbook_entries_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "public"."invitations"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "invitation_music" ADD CONSTRAINT "invitation_music_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "public"."invitations"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "invitation_music" ADD CONSTRAINT "invitation_music_musicId_fkey" FOREIGN KEY ("musicId") REFERENCES "public"."music_library"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "invitation_photos" ADD CONSTRAINT "invitation_photos_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "public"."invitations"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "invitation_stories" ADD CONSTRAINT "invitation_stories_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "public"."invitations"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "invitation_themes" ADD CONSTRAINT "invitation_themes_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "public"."theme_categories"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_themeId_fkey" FOREIGN KEY ("themeId") REFERENCES "public"."invitation_themes"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "public"."subscriptions"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "rsvps" ADD CONSTRAINT "rsvps_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "public"."guests"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "rsvps" ADD CONSTRAINT "rsvps_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "public"."invitations"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_planId_fkey" FOREIGN KEY ("planId") REFERENCES "public"."subscription_plans"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wedding_gifts" ADD CONSTRAINT "wedding_gifts_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "public"."invitations"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "wishes" ADD CONSTRAINT "wishes_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "public"."invitations"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "accounts_userId_idx" ON "accounts" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "audit_logs_actorId_createdAt_idx" ON "audit_logs" USING btree ("actorId","createdAt");--> statement-breakpoint
CREATE INDEX "audit_logs_entity_entityId_idx" ON "audit_logs" USING btree ("entity","entityId");--> statement-breakpoint
CREATE INDEX "email_login_codes_expiresAt_idx" ON "email_login_codes" USING btree ("expiresAt");--> statement-breakpoint
CREATE INDEX "email_registration_codes_expiresAt_idx" ON "email_registration_codes" USING btree ("expiresAt");--> statement-breakpoint
CREATE INDEX "guest_check_ins_checkedInAt_idx" ON "guest_check_ins" USING btree ("checkedInAt");--> statement-breakpoint
CREATE INDEX "guest_visits_guestId_openedAt_idx" ON "guest_visits" USING btree ("guestId","openedAt");--> statement-breakpoint
CREATE INDEX "guests_invitationId_name_idx" ON "guests" USING btree ("invitationId","name");--> statement-breakpoint
CREATE INDEX "invitation_events_invitationId_startsAt_idx" ON "invitation_events" USING btree ("invitationId","startsAt");--> statement-breakpoint
CREATE INDEX "invitation_guestbook_entries_invitationId_createdAt_idx" ON "invitation_guestbook_entries" USING btree ("invitationId","createdAt");--> statement-breakpoint
CREATE INDEX "invitation_photos_invitationId_sortOrder_idx" ON "invitation_photos" USING btree ("invitationId","sortOrder");--> statement-breakpoint
CREATE INDEX "invitation_stories_invitationId_sortOrder_idx" ON "invitation_stories" USING btree ("invitationId","sortOrder");--> statement-breakpoint
CREATE INDEX "invitation_themes_categoryId_isActive_idx" ON "invitation_themes" USING btree ("categoryId","isActive");--> statement-breakpoint
CREATE INDEX "invitations_ownerId_status_idx" ON "invitations" USING btree ("ownerId","status");--> statement-breakpoint
CREATE INDEX "invitations_status_publishedAt_idx" ON "invitations" USING btree ("status","publishedAt");--> statement-breakpoint
CREATE INDEX "music_library_category_isActive_idx" ON "music_library" USING btree ("category","isActive");--> statement-breakpoint
CREATE INDEX "password_reset_tokens_expiresAt_idx" ON "password_reset_tokens" USING btree ("expiresAt");--> statement-breakpoint
CREATE INDEX "payments_subscriptionId_status_idx" ON "payments" USING btree ("subscriptionId","status");--> statement-breakpoint
CREATE UNIQUE INDEX "payments_provider_providerRef_key" ON "payments" USING btree ("provider","providerRef");--> statement-breakpoint
CREATE INDEX "rsvps_invitationId_isApproved_createdAt_idx" ON "rsvps" USING btree ("invitationId","isApproved","createdAt");--> statement-breakpoint
CREATE INDEX "rsvps_status_confirmedAt_idx" ON "rsvps" USING btree ("status","confirmedAt");--> statement-breakpoint
CREATE INDEX "sessions_userId_idx" ON "sessions" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "subscriptions_userId_isActive_idx" ON "subscriptions" USING btree ("userId","isActive");--> statement-breakpoint
CREATE INDEX "users_role_idx" ON "users" USING btree ("role");--> statement-breakpoint
CREATE INDEX "users_createdAt_idx" ON "users" USING btree ("createdAt");--> statement-breakpoint
CREATE INDEX "wedding_gifts_invitationId_sortOrder_idx" ON "wedding_gifts" USING btree ("invitationId","sortOrder");--> statement-breakpoint
CREATE INDEX "wishes_invitationId_isApproved_createdAt_idx" ON "wishes" USING btree ("invitationId","isApproved","createdAt");