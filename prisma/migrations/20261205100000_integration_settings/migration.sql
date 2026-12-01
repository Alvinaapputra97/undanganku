CREATE TABLE "integration_settings" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "smtpManaged" BOOLEAN NOT NULL DEFAULT false,
    "smtpHost" TEXT,
    "smtpPort" INTEGER,
    "smtpSecure" BOOLEAN,
    "smtpUser" TEXT,
    "smtpPasswordEncrypted" TEXT,
    "authEmailFrom" TEXT,
    "midtransManaged" BOOLEAN NOT NULL DEFAULT false,
    "midtransServerKeyEncrypted" TEXT,
    "midtransClientKeyEncrypted" TEXT,
    "midtransIsProduction" BOOLEAN,
    "cloudinaryManaged" BOOLEAN NOT NULL DEFAULT false,
    "cloudinaryCloudName" TEXT,
    "cloudinaryApiKeyEncrypted" TEXT,
    "cloudinaryApiSecretEncrypted" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "integration_settings_pkey" PRIMARY KEY ("id")
);
