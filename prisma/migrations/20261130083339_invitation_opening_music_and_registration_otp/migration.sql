-- AlterTable
ALTER TABLE "invitations" ADD COLUMN     "musicUrl" TEXT,
ADD COLUMN     "openingMessage" TEXT;

-- CreateTable
CREATE TABLE "email_registration_codes" (
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "resendAfter" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_registration_codes_pkey" PRIMARY KEY ("email")
);

-- CreateIndex
CREATE INDEX "email_registration_codes_expiresAt_idx" ON "email_registration_codes"("expiresAt");
