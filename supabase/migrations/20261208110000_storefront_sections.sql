ALTER TABLE public."Category"
  ADD COLUMN IF NOT EXISTS "image" TEXT;

ALTER TABLE public."ShopBanner"
  ADD COLUMN IF NOT EXISTS "placement" TEXT NOT NULL DEFAULT 'HERO';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'ShopBanner_placement_check'
      AND conrelid = 'public."ShopBanner"'::regclass
  ) THEN
    ALTER TABLE public."ShopBanner"
      ADD CONSTRAINT "ShopBanner_placement_check"
      CHECK ("placement" IN ('HERO', 'INLINE'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "ShopBanner_tenantId_placement_isActive_sortOrder_idx"
  ON public."ShopBanner"("tenantId", "placement", "isActive", "sortOrder");
