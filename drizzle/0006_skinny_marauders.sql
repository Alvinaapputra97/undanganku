ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_email_key";--> statement-breakpoint
DROP INDEX IF EXISTS "users_email_key";--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_active_key" ON "users" USING btree ("email") WHERE "deletedAt" IS NULL;