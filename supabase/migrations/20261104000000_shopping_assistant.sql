CREATE TABLE IF NOT EXISTS "ShoppingAssistantSettings" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "welcomeMessage" TEXT NOT NULL DEFAULT '',
  "welcomeMessageAr" TEXT NOT NULL DEFAULT '',
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ShoppingAssistantSettings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ShoppingAssistantFaq" (
  "id" TEXT NOT NULL,
  "question" TEXT NOT NULL,
  "answer" TEXT NOT NULL,
  "questionAr" TEXT,
  "answerAr" TEXT,
  "keywords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "category" TEXT NOT NULL DEFAULT 'general',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ShoppingAssistantFaq_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ShoppingAssistantFaq_isActive_category_idx" ON "ShoppingAssistantFaq"("isActive", "category");

CREATE TABLE IF NOT EXISTS "ShoppingAssistantConversation" (
  "id" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "messages" JSONB NOT NULL DEFAULT '[]'::JSONB,
  "unansweredQuestions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "recommendedProductIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "addedProductIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ShoppingAssistantConversation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ShoppingAssistantConversation_sessionId_key" UNIQUE ("sessionId")
);
CREATE INDEX IF NOT EXISTS "ShoppingAssistantConversation_updatedAt_idx" ON "ShoppingAssistantConversation"("updatedAt");
