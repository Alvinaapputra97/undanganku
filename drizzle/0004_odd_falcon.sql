ALTER TABLE "integration_settings" ADD COLUMN "authEmailProvider" text DEFAULT 'smtp' NOT NULL;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD COLUMN "brevoApiKeyEncrypted" text;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD COLUMN "brevoSenderEmail" text;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD COLUMN "brevoSenderName" text;