-- Configurações (perfil/equipe/preferências) + foto do animal.
-- Migração ADITIVA: apenas ADD COLUMN com defaults seguros; nenhuma
-- coluna existente é alterada/removida e nenhum dado é apagado.
-- IF NOT EXISTS torna a aplicação idempotente em bancos que já tenham
-- recebido alguma coluna manualmente.

-- Clinic: perfil, contato, endereço estruturado, horários e preferências
ALTER TABLE "Clinic" ADD COLUMN IF NOT EXISTS "email" TEXT;
ALTER TABLE "Clinic" ADD COLUMN IF NOT EXISTS "website" TEXT;
ALTER TABLE "Clinic" ADD COLUMN IF NOT EXISTS "logoKey" TEXT;
ALTER TABLE "Clinic" ADD COLUMN IF NOT EXISTS "postalCode" TEXT;
ALTER TABLE "Clinic" ADD COLUMN IF NOT EXISTS "street" TEXT;
ALTER TABLE "Clinic" ADD COLUMN IF NOT EXISTS "number" TEXT;
ALTER TABLE "Clinic" ADD COLUMN IF NOT EXISTS "complement" TEXT;
ALTER TABLE "Clinic" ADD COLUMN IF NOT EXISTS "neighborhood" TEXT;
ALTER TABLE "Clinic" ADD COLUMN IF NOT EXISTS "city" TEXT;
ALTER TABLE "Clinic" ADD COLUMN IF NOT EXISTS "state" TEXT;
ALTER TABLE "Clinic" ADD COLUMN IF NOT EXISTS "openingHours" JSONB;
ALTER TABLE "Clinic" ADD COLUMN IF NOT EXISTS "timezone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo';
ALTER TABLE "Clinic" ADD COLUMN IF NOT EXISTS "dateFormat" TEXT NOT NULL DEFAULT 'DD/MM/YYYY';
ALTER TABLE "Clinic" ADD COLUMN IF NOT EXISTS "reminderPreferences" JSONB;

-- User: nome de exibição, ativação e troca obrigatória de senha (convites)
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "name" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

-- Pet: foto do animal (chave no StorageService, gerada no servidor)
ALTER TABLE "Pet" ADD COLUMN IF NOT EXISTS "photoKey" TEXT;
