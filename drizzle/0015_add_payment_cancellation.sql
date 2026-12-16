ALTER TYPE "public"."PaymentStatus" ADD VALUE 'CANCELLED';--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "providerRequestId" text;