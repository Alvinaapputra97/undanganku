ALTER TABLE "subscription_plans"
ADD COLUMN "guestLimit" INTEGER NOT NULL DEFAULT 100;

ALTER TABLE "payments"
ADD COLUMN "checkoutUrl" TEXT;

CREATE UNIQUE INDEX "payments_provider_providerRef_key"
ON "payments"("provider", "providerRef");

CREATE TABLE "email_login_codes" (
    "email" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "resendAfter" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_login_codes_pkey" PRIMARY KEY ("email")
);

CREATE INDEX "email_login_codes_expiresAt_idx"
ON "email_login_codes"("expiresAt");
