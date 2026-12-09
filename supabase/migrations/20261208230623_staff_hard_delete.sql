-- Preserve business and audit history while removing employee accounts.
ALTER TABLE "Sale" DROP CONSTRAINT IF EXISTS "Sale_userId_fkey";
ALTER TABLE "Sale" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "StockTransfer" DROP CONSTRAINT IF EXISTS "StockTransfer_createdById_fkey";
ALTER TABLE "StockTransfer" ALTER COLUMN "createdById" DROP NOT NULL;
ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CreditInvoice" DROP CONSTRAINT IF EXISTS "CreditInvoice_userId_fkey";
ALTER TABLE "CreditInvoice" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "CreditInvoice" ADD CONSTRAINT "CreditInvoice_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CreditPayment" DROP CONSTRAINT IF EXISTS "CreditPayment_userId_fkey";
ALTER TABLE "CreditPayment" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "CreditPayment" ADD CONSTRAINT "CreditPayment_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "NotificationCampaign" DROP CONSTRAINT IF EXISTS "NotificationCampaign_createdById_fkey";
ALTER TABLE "NotificationCampaign" ALTER COLUMN "createdById" DROP NOT NULL;
ALTER TABLE "NotificationCampaign" ADD CONSTRAINT "NotificationCampaign_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "AuditLog" DROP CONSTRAINT IF EXISTS "AuditLog_userId_fkey";
ALTER TABLE "AuditLog" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
