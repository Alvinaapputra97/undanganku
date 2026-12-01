CREATE TABLE "invitation_guestbook_entries" (
    "id" TEXT NOT NULL,
    "invitationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invitation_guestbook_entries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "invitation_guestbook_entries_invitationId_createdAt_idx"
ON "invitation_guestbook_entries"("invitationId", "createdAt");

ALTER TABLE "invitation_guestbook_entries"
ADD CONSTRAINT "invitation_guestbook_entries_invitationId_fkey"
FOREIGN KEY ("invitationId") REFERENCES "invitations"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
