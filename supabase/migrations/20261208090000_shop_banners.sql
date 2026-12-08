CREATE TABLE IF NOT EXISTS "ShopBanner" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "buttonText" TEXT,
  "buttonUrl" TEXT,
  "desktopImage" TEXT NOT NULL,
  "mobileImage" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "startsAt" TIMESTAMP(3),
  "endsAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ShopBanner_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ShopBanner_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "ShopBanner_tenantId_isActive_sortOrder_idx"
  ON "ShopBanner"("tenantId", "isActive", "sortOrder");

-- The storefront reads banners through the server API. Direct Data API access
-- stays closed; authenticated management is enforced by the server API role check.
ALTER TABLE "ShopBanner" ENABLE ROW LEVEL SECURITY;
