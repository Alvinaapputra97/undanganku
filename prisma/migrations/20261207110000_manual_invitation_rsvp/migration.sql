ALTER TABLE "rsvps"
ADD COLUMN "invitationId" TEXT,
ADD COLUMN "guestName" TEXT,
ADD COLUMN "message" TEXT,
ADD COLUMN "isApproved" BOOLEAN NOT NULL DEFAULT true,
ALTER COLUMN "guestId" DROP NOT NULL;

ALTER TABLE "rsvps"
ADD CONSTRAINT "rsvps_invitationId_fkey"
FOREIGN KEY ("invitationId") REFERENCES "invitations"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "rsvps_invitationId_isApproved_createdAt_idx"
ON "rsvps"("invitationId", "isApproved", "createdAt");
