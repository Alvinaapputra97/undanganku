ALTER TABLE "invitations" ADD COLUMN "adatKey" text;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "adatRitesEnabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "adatRites" jsonb DEFAULT '[]'::jsonb NOT NULL;