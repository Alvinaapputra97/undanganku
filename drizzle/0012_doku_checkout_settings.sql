ALTER TABLE "integration_settings" ADD COLUMN "dokuEnabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD COLUMN "dokuManaged" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD COLUMN "dokuClientIdEncrypted" text;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD COLUMN "dokuSecretKeyEncrypted" text;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD COLUMN "dokuIsProduction" boolean;