import { prisma } from './prisma';

export async function ensureNotificationCampaignTable() {
  await prisma.$executeRawUnsafe(`
DO $$ BEGIN
    CREATE TYPE "NotificationCampaignKind" AS ENUM ('OFFER', 'PROMO_CODE', 'ANNOUNCEMENT');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "NotificationCampaign" (
    "id" TEXT NOT NULL,
    "kind" "NotificationCampaignKind" NOT NULL,
    "title" TEXT NOT NULL,
    "titleAr" TEXT,
    "message" TEXT NOT NULL,
    "messageAr" TEXT,
    "code" TEXT,
    "discountPercent" DOUBLE PRECISION,
    "targetUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "startsAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationCampaign_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "NotificationCampaign_kind_isActive_createdAt_idx" ON "NotificationCampaign"("kind", "isActive", "createdAt");
CREATE INDEX IF NOT EXISTS "NotificationCampaign_code_idx" ON "NotificationCampaign"("code");
CREATE INDEX IF NOT EXISTS "NotificationCampaign_expiresAt_idx" ON "NotificationCampaign"("expiresAt");

DO $$ BEGIN
    ALTER TABLE "NotificationCampaign"
      ADD CONSTRAINT "NotificationCampaign_createdById_fkey"
      FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
`);
}
