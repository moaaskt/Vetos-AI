---
phase: 18-refinamento-de-seguranca-infraestrutura-e-testes-e2e
plan: 18
subsystem: security-infra-e2e
tags: [security, rbac, throttler, rate-limit, redis, helmet, webhooks, hmac, playwright, e2e, refactor]
provides:
  - RBAC mínimo reutilizável com @Roles() e RolesGuard (Role.SUPERADMIN em change-plan)
  - Validação estrita de DTO via class-validator no módulo de billing
  - Throttler rate limiting global e granular (Meta webhook 200 req/min, subscription 60 req/min, auth/billing 10 req/min)
  - RedisModule global como singleton injetável (REDIS_CLIENT) eliminando require('ioredis')
  - Hardening HTTP com helmet e CORS restrito a CORS_ORIGINS
  - Webhooks fail-closed da Meta (X-Hub-Signature-256) e Billing (x-webhook-signature) com HMAC-SHA256 e timingSafeEqual
  - Refatoração do PetDetails.tsx com extração de AttachmentThumbnail e AttachmentsTab
  - Suítes e2e reais no backend (security.e2e-spec.ts) e setup do Playwright no frontend
affects: [auth, billing, notifications, scheduler, dashboard, frontend-petdetails, ci-cd]
requirements-completed:
  - REQ-RBAC
  - REQ-INPUT-VALIDATION
  - REQ-RATE-LIMIT
  - REQ-REDIS-MODULE
  - REQ-HTTP-HARDENING
  - REQ-WEBHOOK-AUTH
  - REQ-PETDETAILS-REFACTOR
  - REQ-E2E
completed: 2026-10-15
---

# Phase 18: Refinamento de Segurança, Infraestrutura e Testes e2e Summary

**Conclusão e validação completa das Waves 1 e 2 da Phase 18.**

## 1. Conquistas Principais

### A. Autorização e RBAC (Role-Based Access Control)
- **RolesGuard & @Roles():** Criados `roles.decorator.ts` e `roles.guard.ts` suportando metadados de roles pelo Reflector do NestJS.
- **Proteção do Endpoint `POST /billing/change-plan`:** 
  - Decorado com `@UseGuards(JwtAuthGuard, RolesGuard)` e `@Roles(Role.SUPERADMIN)`.
  - Usuários com papel `STAFF` ou `ADMIN` são bloqueados imediatamente com **403 Forbidden**.
  - O método `changePlan` em `BillingService` preserva overrides customizados (`customMaxStaffSeats`, `customMaxNotifications`, `customMaxStorage`, `customFeatures`) quando o ator é `SUPERADMIN`, e os zera caso seja o próprio tenant executando.
- **Cobertura de Testes:** Testes unitários completos em `roles.guard.spec.ts` (5 testes) e `billing.service.spec.ts` (13 testes).

### B. Validação de Entrada Escopada
- Instalação de `class-validator` e `class-transformer`.
- Validações em `ChangePlanDto` (`@IsString()`, `@IsNotEmpty()`).
- Aplicação de `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })` escopada no endpoint de faturamento, evitando quebras acidentais em DTOs legados que não possuem decorators.

### C. Módulo Redis Global (`RedisModule`)
- Criado `backend/src/redis/redis.module.ts` e token `REDIS_CLIENT`.
- Conexão singleton gerenciada pelo ciclo de vida do NestJS com reconexão resiliente e graceful shutdown (`onApplicationShutdown`).
- Refatorados `DashboardService` e `SchedulerService`, eliminando 100% dos blocos com `require('ioredis')` e chamadas avulsas a `redis.disconnect()`.

### D. Rate Limiting e Throttling em Camadas
- Instalação e configuração de `@nestjs/throttler` no `AppModule` como `APP_GUARD`.
- **Limites Granulares Aplicados:**
  - `POST /webhooks/meta-whatsapp`: Limite generoso de **200 req/min** (`@Throttle({ default: { limit: 200, ttl: 60000 } })`).
  - `GET /billing/subscription`: Limite alto de **60 req/min** por usuário/IP.
  - `POST /billing/change-plan`: Limite restrito de **10 req/min**.
  - `POST /auth/login` e `POST /auth/register`: Limite restrito de **10 req/min** anti-brute-force.
  - Limite padrão global: **120 req/min** por IP.

### E. Webhooks Fail-Closed com HMAC SHA-256
- `NestFactory.create(AppModule, { rawBody: true })` habilitado no `main.ts`.
- `MetaSignatureGuard`: Validação obrigatória do header `X-Hub-Signature-256` utilizando `crypto.timingSafeEqual` contra `META_APP_SECRET`. Aplicado apenas no POST; o GET de handshake permanece público.
- `BillingWebhookGuard`: Validação obrigatória do header `x-webhook-signature` contra `BILLING_WEBHOOK_SECRET`.
- Testes unitários em `meta-signature.guard.spec.ts` (4 testes) e `billing-webhook.guard.spec.ts` (4 testes).

### F. Hardening HTTP
- Inclusão do middleware `helmet` configurado com `crossOriginResourcePolicy: { policy: 'cross-origin' }` para suportar visualização e download de laudos, anexos clínicos e PDFs médicos.
- Restrição de CORS via variável `CORS_ORIGINS`, com fallback estrito em produção e suporte a localhost em ambiente de desenvolvimento.

### G. Refatoração do `PetDetails.tsx`
- Componente original de 2.184 linhas modularizado.
- Extraído `frontend/src/components/pet-details/AttachmentThumbnail.tsx`.
- Extraído `frontend/src/components/pet-details/AttachmentsTab.tsx` com dropzone completa, skeletons, galeria de cards e badges.
- `PetDetails.tsx` reduzido em mais de 260 linhas sem nenhuma quebra de funcionalidade.
- `npm run build` do frontend compilou perfeitamente em 752ms.

### H. Testes e2e (Backend & Frontend)
- Backend: Suíte de segurança e2e `test/security.e2e-spec.ts` cobrindo Helmet headers, 401 em rotas privadas, 401 em webhooks sem assinatura, e 403 para `STAFF`/`ADMIN` em `change-plan`. Suíte passou com 100% de sucesso.
- Frontend: Configurado `@playwright/test` e criado `e2e/smoke.spec.ts` com script `npm run test:e2e`.

---

## 2. Backlog de Auditoria RBAC (Outros Controllers)
Durante a auditoria, mapeamos endpoints administrativos que ainda utilizam apenas `JwtAuthGuard` sem restrição de papel, recomendados para fases futuras de endurecimento:
1. `POST /users`: Criação de novos membros da clínica (deve ser restrito a `ADMIN`).
2. `PATCH /clinics/:id`: Atualização cadastral da clínica (deve ser restrito a `ADMIN`).
3. `POST /notifications/config`: Configurações de credenciais SMTP e Meta WhatsApp (deve ser restrito a `ADMIN`).
4. `POST /consent-terms`: Criação de modelos de termos legais (deve ser restrito a `ADMIN`).

---

## 3. Avaliação do CI/CD (`.github/workflows/deploy.yml`)
- **Constatação:** O pipeline atual dispara no push para `main` e executa um SSH direto no VPS (`git pull` + `docker compose up -d`), sem executar `npm test` ou `npm run build`.
- **Recomendação de CI pré-deploy:**
  Adicionar um job `test-and-build` prévio com `needs: test-and-build` no job de deploy:
  ```yaml
  jobs:
    test-and-build:
      runs-on: ubuntu-latest
      steps:
        - uses: actions/checkout@v4
        - uses: actions/setup-node@v4
          with:
            node-version: 20
        - run: npm ci --prefix backend && npm test --prefix backend && npm run build --prefix backend
        - run: npm ci --prefix frontend && npm run build --prefix frontend
  ```
