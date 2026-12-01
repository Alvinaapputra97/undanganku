ALTER TABLE "integration_settings" ADD COLUMN "vercelBlobTokenEncrypted" text;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD COLUMN "s3Endpoint" text;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD COLUMN "s3Bucket" text;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD COLUMN "s3Region" text;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD COLUMN "s3PublicBaseUrl" text;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD COLUMN "s3AccessKeyIdEncrypted" text;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD COLUMN "s3SecretAccessKeyEncrypted" text;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD COLUMN "s3ForcePathStyle" boolean DEFAULT true NOT NULL;