CREATE TABLE "guest_check_ins" (
    "id" TEXT NOT NULL,
    "guestId" TEXT NOT NULL,
    "attendeeCount" INTEGER NOT NULL DEFAULT 1,
    "checkedInAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guest_check_ins_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "guest_check_ins_guestId_key" ON "guest_check_ins"("guestId");
CREATE INDEX "guest_check_ins_checkedInAt_idx" ON "guest_check_ins"("checkedInAt");

ALTER TABLE "guest_check_ins"
ADD CONSTRAINT "guest_check_ins_guestId_fkey"
FOREIGN KEY ("guestId") REFERENCES "guests"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
