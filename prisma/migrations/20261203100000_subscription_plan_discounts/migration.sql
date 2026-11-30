ALTER TABLE "subscription_plans"
ADD COLUMN "discountType" TEXT,
ADD COLUMN "discountValue" INTEGER,
ADD COLUMN "discountStartsAt" TIMESTAMP(3),
ADD COLUMN "discountEndsAt" TIMESTAMP(3);
