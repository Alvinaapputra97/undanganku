ALTER TABLE "integration_settings" ADD COLUMN "geminiManaged" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD COLUMN "geminiApiKeyEncrypted" text;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD COLUMN "geminiModel" text;