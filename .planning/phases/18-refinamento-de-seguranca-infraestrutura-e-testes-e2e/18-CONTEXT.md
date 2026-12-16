# Phase 18: Refinamento de Segurança, Infraestrutura e Testes e2e - Context

**Gathered:** 2026-10-14  
**Status:** Ready for planning (2 decisões de produto em aberto, ver `<open_decisions>`)  

<domain>
## Phase Boundary

Sanar débitos técnicos e riscos de segurança **comprovados por auditoria do código atual** (não por suposição do roadmap):

1. **Autorização (RBAC)** — fechar a ausência de controle de papéis, começando pelo `POST /billing/change-plan`.
2. **Validação de entrada** — o backend não tem `class-validator` nem `ValidationPipe`.
3. **Rate limiting** — nenhuma proteção contra flood em login, magic link, webhooks e endpoints que disparam e-mail/WhatsApp.
4. **Redis como módulo NestJS** — remover conexões `ioredis` criadas por chamada.
5. **Hardening HTTP** — `helmet` e CORS restrito.
6. **Webhooks autenticados** — Meta e billing sem validação de assinatura.
7. **Refatoração do `PetDetails.tsx`** — 2.184 linhas.
8. **Testes e2e** — hoje só existe o boilerplate quebrado do Nest.

Fora do escopo: integração real com gateway (Stripe/Asaas), IA (Phase 17), migração global de todos os DTOs existentes.

</domain>

<evidence>
## Evidências da Auditoria (fatos verificados em 2026-10-14)

| # | Achado | Arquivo / evidência |
|---|---|---|
| E-01 | `POST /billing/change-plan` só tem `JwtAuthGuard`. Qualquer usuário autenticado (inclusive `STAFF`) troca o plano da clínica sem pagamento. | `backend/src/billing/billing.controller.ts` L30-34 |
| E-02 | `changePlan` zera `customMaxStaffSeats/Notifications/Storage` e `customFeatures`, apagando overrides concedidos pelo SuperAdmin. | `backend/src/billing/billing.service.ts` L220-229 |
| E-03 | Não existe `RolesGuard` nem `@Roles()`. O enum `Role` é `ADMIN`, `STAFF`, `SUPERADMIN`. Papel só é checado ad hoc em `dashboard.controller.ts` L23. | grep em `backend/src` |
| E-04 | Guards são aplicados por controller (`@UseGuards(JwtAuthGuard)`); não há `APP_GUARD` global. | grep em `backend/src` |
| E-05 | Sem `class-validator`/`class-transformer` no `package.json` e sem `ValidationPipe`. `ChangePlanDto` é uma classe sem decorators. | `backend/package.json`, `main.ts`, `change-plan.dto.ts` |
| E-06 | Sem `@nestjs/throttler`. | grep em `backend/src` e `package.json` |
| E-07 | `ioredis` é importado via `require` e uma conexão nova é aberta/fechada a cada chamada em `dashboard.service.ts` L175-192 e `scheduler.service.ts` L256-266. BullMQ configurado direto no `app.module.ts` L36-37. | arquivos citados |
| E-08 | `main.ts` usa `app.enableCors()` sem origem restrita e sem `helmet`. | `backend/src/main.ts` |
| E-09 | `POST /billing/webhook` é público e o header `x-webhook-signature` não é validado (hoje é stub sem efeito colateral). O `MetaWebhookController` (`webhooks/meta-whatsapp`) não tem nenhuma ocorrência de `signature`, `createHmac` ou `rawBody`. | `billing.service.ts` L315; `meta-webhook.controller.ts` |
| E-10 | `backend/test/app.e2e-spec.ts` é o boilerplate (`GET /` → "Hello World!"), incompatível com o app real. Não há Playwright/Cypress no frontend. | `backend/test/`, `frontend/package.json` |
| E-11 | `PetDetails.tsx` tem 2.184 linhas (roadmap citava 36 KB). Já contém `AttachmentThumbnail` (L53) e abas `timeline`/`attachments`. | `frontend/src/pages/PetDetails.tsx` |
| E-12 | Existem `docker-compose.yml` e `.github/workflows/deploy.yml` (pipeline de deploy). | raiz do repositório |

**Hipóteses ainda não verificadas** (devem virar tarefa de verificação, não suposição): se o `deploy.yml` roda testes antes do deploy; se há proxy reverso à frente da API (afeta o IP real no throttling).

</evidence>

<decisions>
## Implementation Decisions

### D-01: RBAC mínimo e reutilizável
- Criar `backend/src/auth/roles.decorator.ts` (`@Roles(...roles: Role[])`) e `backend/src/auth/roles.guard.ts` (`RolesGuard`, lê `user.role` do JWT já populado por `jwt.strategy.ts`).
- Aplicar **somente** onde há risco comprovado nesta fase: `POST /billing/change-plan` → `ADMIN` e `SUPERADMIN`.
- Não aplicar globalmente nesta fase. Auditar os demais controllers e registrar o resultado como backlog (ver Task 1).

### D-02: Validação por escopo, não global
- Instalar `class-validator` e `class-transformer`.
- **Não** habilitar `ValidationPipe` global com `whitelist: true` nesta fase: os DTOs existentes não têm decorators e o `whitelist` removeria todas as propriedades, quebrando endpoints em produção.
- Aplicar `@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))` apenas nos endpoints novos/endurecidos (billing). Migração global vira fase futura.

### D-03: Throttling em camadas
- `@nestjs/throttler` com `ThrottlerGuard` global e limite padrão generoso, mais limites estritos por rota via `@Throttle()` em: login, magic link do tutor, `POST /billing/change-plan`, webhooks e endpoints de disparo manual/teste de notificação.
- Storage em memória por padrão; storage em Redis só se houver mais de uma instância da API (verificar `docker-compose.yml`/deploy).

### D-04: `RedisModule` global
- `backend/src/redis/redis.module.ts` (`@Global()`) expondo o provider `REDIS_CLIENT` (ioredis único, `lazyConnect`, `OnModuleDestroy` com `quit()`).
- Refatorar `DashboardService` e `SchedulerService` para injetar `REDIS_CLIENT`. Atualizar os specs afetados com mock do provider.
- `BullModule.forRoot` passa a ler host/porta de um único ponto de configuração.

### D-05: Hardening HTTP
- Adicionar `helmet`. CORS com `origin` vindo de `CORS_ORIGINS` (lista separada por vírgula); fallback restritivo em produção, permissivo em `NODE_ENV=development`.

### D-06: Webhooks fail-closed
- **Meta:** validar `X-Hub-Signature-256` (HMAC SHA-256 do corpo bruto com o app secret). Requer `rawBody: true` no `NestFactory.create`.
- **Billing:** rejeitar (`401`) quando `BILLING_WEBHOOK_SECRET` não estiver configurado ou a assinatura for inválida; comparar com `timingSafeEqual`.
- O endpoint de verificação (GET) da Meta não deve ser quebrado.

### D-07: Refatoração do `PetDetails.tsx` sem mudança de comportamento
- Extrair para `frontend/src/components/pet-details/`: `AttachmentThumbnail`, aba de anexos, aba de timeline e modais, por costuras já existentes no arquivo. Sem alterar chamadas de API, estados expostos ou UI.
- Critério: `npm run build` limpo e UAT manual das abas (timeline, anexos, upload, lightbox, exclusão).

### D-08: Estratégia de testes e2e
- **Backend (supertest):** substituir o boilerplate por e2e reais contra Postgres/Redis de teste (docker-compose de teste) cobrindo: isolamento de tenant, RBAC do `change-plan` (STAFF → 403, ADMIN → 200), enforcement de cota (403) e throttling (429).
- **Frontend (Playwright):** smoke tests dos fluxos críticos (login → pets → anexo; `/billing`). Escolha de Playwright em vez de Cypress por menor custo de CI e suporte a múltiplos navegadores; revisável.

</decisions>

<open_decisions>
## Decisões de produto em aberto (precisam de resposta do usuário)

1. **Self-service de upgrade:** com RBAC aplicado, um `ADMIN` ainda consegue mover a própria clínica para *Enterprise* sem pagamento (não há gateway). Opções: (a) manter assim até o gateway existir; (b) restringir `change-plan` a `SUPERADMIN` e transformar o fluxo da clínica em "solicitar upgrade"; (c) permitir apenas downgrade para `ADMIN`. **Sugestão: (b)** até a integração de pagamento.
2. **Overrides do SuperAdmin:** `changePlan` deve continuar zerando `custom*`? **Sugestão:** preservar overrides quando o ator é `SUPERADMIN` e zerar apenas em troca feita pelo próprio tenant.

Enquanto não respondidas, o plano implementa a opção sugerida (b) e a sugerida em (2); mudar é uma alteração de uma linha de `@Roles` e de uma condição em `changePlan`.

</open_decisions>

<canonical_refs>
## Canonical References

- `.planning/ROADMAP.md` — Phase 18
- `.planning/STATE.md`
- `backend/src/billing/billing.controller.ts`, `billing.service.ts`
- `backend/src/auth/jwt.strategy.ts`, `jwt-auth.guard.ts`
- `backend/src/notifications/webhooks/meta-webhook.controller.ts`
- `backend/src/dashboard/dashboard.service.ts`, `backend/src/scheduler/scheduler.service.ts`
- `backend/src/main.ts`, `backend/src/app.module.ts`
- `frontend/src/pages/PetDetails.tsx`
- `docker-compose.yml`, `.github/workflows/deploy.yml`

</canonical_refs>
