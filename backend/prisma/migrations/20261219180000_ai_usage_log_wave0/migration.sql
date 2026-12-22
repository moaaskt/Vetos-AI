-- Phase 19 wave 0: auditoria/contador de uso de IA por clínica (aditivo).
CREATE TABLE IF NOT EXISTS "AiUsageLog" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT,
    "model" TEXT NOT NULL,
    "tier" TEXT NOT NULL DEFAULT 'primary',
    "status" TEXT NOT NULL,
    "promptTokens" INTEGER,
    "completionTokens" INTEGER,
    "totalTokens" INTEGER,
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiUsageLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AiUsageLog_clinicId_createdAt_idx" ON "AiUsageLog"("clinicId", "createdAt");
