ALTER TABLE "public"."ShoppingAssistantSettings"
ADD COLUMN IF NOT EXISTS "externalAiEnabled" BOOLEAN NOT NULL DEFAULT false;
