---
phase: 18-refinamento-de-seguranca-infraestrutura-e-testes-e2e
plan: "18"
type: execute
wave: 1
depends_on: []
files_modified:
  - backend/package.json
  - backend/src/main.ts
  - backend/src/app.module.ts
  - backend/src/auth/roles.decorator.ts
  - backend/src/auth/roles.guard.ts
  - backend/src/auth/roles.guard.spec.ts
  - backend/src/billing/billing.controller.ts
  - backend/src/billing/billing.service.ts
  - backend/src/billing/billing.service.spec.ts
  - backend/src/billing/dto/change-plan.dto.ts
  - backend/src/billing/billing-webhook.guard.ts
  - backend/src/redis/redis.module.ts
  - backend/src/dashboard/dashboard.service.ts
  - backend/src/scheduler/scheduler.service.ts
  - backend/src/notifications/webhooks/meta-webhook.controller.ts
  - backend/src/notifications/webhooks/meta-signature.guard.ts
  - backend/test/jest-e2e.json
  - backend/test/*.e2e-spec.ts
  - frontend/src/pages/PetDetails.tsx
  - frontend/src/components/pet-details/*
  - frontend/playwright.config.ts
  - frontend/e2e/*
autonomous: true
requirements: ["REQ-RBAC", "REQ-INPUT-VALIDATION", "REQ-RATE-LIMIT", "REQ-REDIS-MODULE", "REQ-HTTP-HARDENING", "REQ-WEBHOOK-AUTH", "REQ-PETDETAILS-REFACTOR", "REQ-E2E"]

must_haves:
  truths:
    - "STAFF recebe 403 em POST /billing/change-plan; apenas o papel autorizado (ver open_decisions) consegue trocar o plano."
    - "Payload inválido em POST /billing/change-plan retorna 400, sem afetar os demais endpoints."
    - "Rotas sensíveis (login, magic link, change-plan, webhooks, disparo manual) retornam 429 após exceder o limite."
    - "Nenhum serviço abre conexão ioredis por chamada; existe um único REDIS_CLIENT injetável."
    - "Webhooks Meta e billing rejeitam requisições sem assinatura válida (fail-closed)."
    - "A API responde com headers do helmet e CORS restrito por CORS_ORIGINS."
    - "PetDetails.tsx deixa de concentrar as abas e modais, sem regressão funcional."
    - "npm run test:e2e do backend e os smoke tests Playwright passam contra ambiente de teste."
  artifacts:
    - path: "backend/src/auth/roles.guard.ts"
      provides: "Guard de autorização por papel reutilizável"
    - path: "backend/src/redis/redis.module.ts"
      provides: "Provider global REDIS_CLIENT"
    - path: "backend/src/notifications/webhooks/meta-signature.guard.ts"
      provides: "Validação HMAC X-Hub-Signature-256"
    - path: "backend/test/security.e2e-spec.ts"
      provides: "e2e de RBAC, throttling e isolamento de tenant"
---

<objective>
Fechar os riscos de segurança e débitos de infraestrutura comprovados na auditoria de 2026-10-14 (evidências E-01 a E-12 em 18-CONTEXT.md) e criar uma base de testes e2e real.

Purpose: impedir que qualquer usuário do tenant altere o plano sem autorização, proteger a API contra flood e webhooks forjados, centralizar o Redis e reduzir o risco de manutenção do frontend.
Output: RBAC, validação escopada, throttling, RedisModule, hardening HTTP, webhooks autenticados, PetDetails modularizado e suítes e2e backend/frontend.
</objective>

<execution_context>
@~/.gemini/antigravity/gsd-core/workflows/execute-plan.md
@~/.gemini/antigravity/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@.planning/ROADMAP.md
@.planning/phases/18-refinamento-de-seguranca-infraestrutura-e-testes-e2e/18-CONTEXT.md
@backend/src/billing/billing.controller.ts
@backend/src/billing/billing.service.ts
@backend/src/auth/jwt.strategy.ts
@backend/src/main.ts
@backend/src/app.module.ts
</context>

<waves>
- **Wave 1 (backend, segurança e infra):** Tasks 1 a 6. Cada task termina com `npm test` e `npm run build` verdes.
- **Wave 2 (qualidade):** Tasks 7 a 9. Dependem da Wave 1 porque os e2e exercitam RBAC e throttling.
- Recomendação: se a execução ficar longa, dividir em 18A (Wave 1) e 18B (Wave 2) sem alterar o conteúdo das tasks.
</waves>

<tasks>

<task type="auto">
  <name>Task 1: RBAC mínimo e proteção do change-plan</name>
  <read_first>backend/src/billing/billing.controller.ts, backend/src/auth/jwt.strategy.ts, backend/src/dashboard/dashboard.controller.ts</read_first>
  <files>
    backend/src/auth/roles.decorator.ts
    backend/src/auth/roles.guard.ts
    backend/src/auth/roles.guard.spec.ts
    backend/src/billing/billing.controller.ts
    backend/src/billing/billing.service.ts
    backend/src/billing/billing.service.spec.ts
  </files>
  <action>
    1. Criar `@Roles(...roles: Role[])` (SetMetadata) e `RolesGuard` (Reflector; 403 quando `user.role` não está na lista; sem metadata = permite).
    2. Em `BillingController`, aplicar `@UseGuards(JwtAuthGuard, RolesGuard)` e `@Roles(Role.SUPERADMIN)` (opção sugerida (b) de open_decisions; trocar para `ADMIN, SUPERADMIN` se o usuário preferir (a)) em `POST /billing/change-plan`.
    3. Em `changePlan`, receber o papel do ator e preservar `custom*` quando `SUPERADMIN`, zerando apenas em troca feita pelo próprio tenant (sugestão (2)).
    4. Auditoria de papéis nos demais controllers: listar em `18-SUMMARY.md` (backlog) quais endpoints destrutivos/administrativos (`users`, `clinics`, `notifications` config, `consent-terms`) não têm checagem de papel. Não alterar esses controllers nesta task.
    5. Testes: `roles.guard.spec.ts` (permite/nega/sem metadata) e casos novos em `billing.service.spec.ts` (preservação de overrides por SUPERADMIN).
  </action>
  <verify>
    <automated>npm test --prefix backend</automated>
    <automated>npm run build --prefix backend</automated>
  </verify>
  <acceptance_criteria>
    - STAFF recebe 403 em `POST /billing/change-plan`.
    - Overrides `custom*` são preservados quando o ator é SUPERADMIN.
    - Lista de controllers sem RBAC registrada no summary.
  </acceptance_criteria>
  <done>RBAC mínimo ativo e change-plan protegido.</done>
</task>

<task type="auto">
  <name>Task 2: Validação de entrada escopada ao billing</name>
  <read_first>backend/src/billing/dto/change-plan.dto.ts, backend/package.json</read_first>
  <files>
    backend/package.json
    backend/src/billing/dto/change-plan.dto.ts
    backend/src/billing/billing.controller.ts
  </files>
  <action>
    1. `npm install class-validator class-transformer --prefix backend`.
    2. `ChangePlanDto`: `@IsString() @IsNotEmpty()` (e `@IsUUID()` se `Plan.id` for UUID; verificar no schema antes).
    3. Aplicar `@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))` no `POST /billing/change-plan`. **Não** registrar pipe global (ver D-02).
    4. Teste de controller/e2e: body vazio e propriedade extra retornam 400.
  </action>
  <verify>
    <automated>npm test --prefix backend</automated>
    <automated>npm run build --prefix backend</automated>
  </verify>
  <acceptance_criteria>
    - Payload inválido retorna 400; endpoints existentes seguem inalterados.
  </acceptance_criteria>
  <done>Validação ativa onde foi endurecido, sem risco de regressão global.</done>
</task>

<task type="auto">
  <name>Task 3: RedisModule global e refatoração dos consumidores</name>
  <read_first>backend/src/dashboard/dashboard.service.ts, backend/src/scheduler/scheduler.service.ts, backend/src/app.module.ts</read_first>
  <files>
    backend/src/redis/redis.module.ts
    backend/src/app.module.ts
    backend/src/dashboard/dashboard.service.ts
    backend/src/scheduler/scheduler.service.ts
  </files>
  <action>
    1. Criar `RedisModule` (`@Global()`), token `REDIS_CLIENT`, config por `REDIS_URL` ou `REDIS_HOST/REDIS_PORT` (mesma lógica hoje duplicada), `lazyConnect`, `onModuleDestroy → quit()`.
    2. Registrar no `AppModule`; reutilizar a mesma config no `BullModule.forRoot` (app.module.ts L36-37).
    3. `DashboardService` e `SchedulerService`: injetar `REDIS_CLIENT`, remover `require('ioredis')` e `disconnect()` por chamada, preservando o tratamento de falha atual (cache de métricas não pode derrubar a requisição).
    4. Atualizar os specs afetados (`scheduler.service.spec.ts` e specs do dashboard, se existirem) com mock do provider.
  </action>
  <verify>
    <automated>npm test --prefix backend</automated>
    <automated>npm run build --prefix backend</automated>
  </verify>
  <acceptance_criteria>
    - `grep -rn "require('ioredis')" backend/src` não retorna resultados.
    - Comportamento de cache de métricas globais preservado.
  </acceptance_criteria>
  <done>Redis centralizado em um provider único.</done>
</task>

<task type="auto">
  <name>Task 4: Throttler (rate limiting em camadas)</name>
  <read_first>backend/src/auth/auth.controller.ts, backend/src/notifications/notifications.controller.ts, docker-compose.yml, .github/workflows/deploy.yml</read_first>
  <files>
    backend/package.json
    backend/src/app.module.ts
    backend/src/main.ts
    backend/src/auth/auth.controller.ts
    backend/src/billing/billing.controller.ts
    backend/src/notifications/notifications.controller.ts
  </files>
  <action>
    1. Verificar se há proxy reverso à frente da API (nginx do frontend, deploy). Se houver, `app.set('trust proxy', 1)` em `main.ts` para o IP real; registrar a conclusão no summary.
    2. `npm install @nestjs/throttler --prefix backend`; registrar `ThrottlerModule.forRoot` e `ThrottlerGuard` como `APP_GUARD` com limite padrão generoso (ex.: 120 req/min por IP).
    3. `@Throttle()` estrito em: login, magic link do tutor, `POST /billing/change-plan`, webhooks, e endpoints de disparo manual/teste de notificação (identificar os nomes reais no controller antes).
    4. `@SkipThrottle()` apenas em health/`GET /` se existir.
    5. Storage em Redis somente se a análise do deploy indicar mais de uma instância da API; caso contrário manter memória e registrar a decisão.
  </action>
  <verify>
    <automated>npm test --prefix backend</automated>
    <automated>npm run build --prefix backend</automated>
  </verify>
  <acceptance_criteria>
    - Rotas sensíveis retornam 429 após o limite; demais fluxos normais seguem funcionando.
    - Decisão sobre proxy e storage registrada.
  </acceptance_criteria>
  <done>Rate limiting global ativo com limites estritos nas rotas de risco.</done>
</task>

<task type="auto">
  <name>Task 5: Webhooks fail-closed (Meta e billing)</name>
  <read_first>backend/src/notifications/webhooks/meta-webhook.controller.ts, backend/src/billing/billing.controller.ts, backend/src/notifications/webhooks/meta-webhook.controller.spec.ts</read_first>
  <files>
    backend/src/main.ts
    backend/src/notifications/webhooks/meta-signature.guard.ts
    backend/src/notifications/webhooks/meta-webhook.controller.ts
    backend/src/billing/billing-webhook.guard.ts
    backend/src/billing/billing.controller.ts
  </files>
  <action>
    1. `NestFactory.create(AppModule, { rawBody: true })` para disponibilizar `req.rawBody`.
    2. `MetaSignatureGuard`: validar `X-Hub-Signature-256` (`sha256=` + HMAC do rawBody com `META_APP_SECRET`) com `timingSafeEqual`; 401 se ausente/ inválida/ segredo não configurado. Aplicar **somente** no `POST`; manter o `GET` de verificação do webhook intacto e coberto por teste.
    3. `BillingWebhookGuard`: mesma técnica com `BILLING_WEBHOOK_SECRET` e o header `x-webhook-signature`; fail-closed quando o segredo não existir.
    4. Documentar as novas variáveis em `.env.example` (verificar se o arquivo existe antes) sem valores reais.
    5. Atualizar `meta-webhook.controller.spec.ts` e criar specs dos guards.
  </action>
  <verify>
    <automated>npm test --prefix backend</automated>
    <automated>npm run build --prefix backend</automated>
  </verify>
  <acceptance_criteria>
    - POST sem assinatura válida retorna 401 em ambos os webhooks.
    - GET de verificação da Meta continua funcionando.
  </acceptance_criteria>
  <done>Webhooks autenticados e fail-closed.</done>
</task>

<task type="auto">
  <name>Task 6: Helmet e CORS restrito</name>
  <read_first>backend/src/main.ts</read_first>
  <files>
    backend/package.json
    backend/src/main.ts
  </files>
  <action>
    1. `npm install helmet --prefix backend`; `app.use(helmet())`.
    2. Substituir `app.enableCors()` por `origin` derivado de `CORS_ORIGINS` (lista por vírgula). Em `NODE_ENV=development`, permitir `http://localhost:*`; em produção, sem a variável, negar origens cruzadas.
    3. Confirmar que o download autenticado de anexos (blob via Axios) e o Portal do Tutor continuam funcionando com o `Cross-Origin-Resource-Policy` do helmet (ajustar se necessário).
  </action>
  <verify>
    <automated>npm run build --prefix backend</automated>
  </verify>
  <acceptance_criteria>
    - Headers de segurança presentes; frontend em dev e produção continua consumindo a API.
  </acceptance_criteria>
  <done>Hardening HTTP aplicado.</done>
</task>

<task type="auto">
  <name>Task 7: Refatoração do PetDetails.tsx</name>
  <read_first>frontend/src/pages/PetDetails.tsx</read_first>
  <files>
    frontend/src/pages/PetDetails.tsx
    frontend/src/components/pet-details/
  </files>
  <action>
    1. Mapear as costuras do arquivo (AttachmentThumbnail L53, abas `timeline`/`attachments`, modais) e listá-las antes de mover código.
    2. Extrair por componente, um commit por extração, mantendo props explícitas e **sem alterar** chamadas de API, estados ou UI.
    3. Meta: `PetDetails.tsx` reduzido a orquestração (estado + composição). Não exigir tamanho exato; exigir ausência de regressão.
    4. Executar `npm run build` e `npm run lint` do frontend após cada extração.
  </action>
  <verify>
    <automated>npm run build --prefix frontend</automated>
  </verify>
  <acceptance_criteria>
    - Build e lint limpos; abas, upload, lightbox, download e exclusão se comportam como antes (UAT manual registrado).
  </acceptance_criteria>
  <done>PetDetails modularizado sem regressão.</done>
</task>

<task type="auto">
  <name>Task 8: e2e do backend (supertest)</name>
  <read_first>backend/test/app.e2e-spec.ts, backend/test/jest-e2e.json, docker-compose.yml</read_first>
  <files>
    backend/test/jest-e2e.json
    backend/test/app.e2e-spec.ts
    backend/test/security.e2e-spec.ts
    docker-compose.yml
  </files>
  <action>
    1. Substituir o boilerplate (`GET /` → "Hello World!") por um teste de saúde que reflita a rota real, ou removê-lo se não existir rota raiz.
    2. Definir ambiente de teste isolado (banco e Redis dedicados, `DATABASE_URL` de teste). **Nunca** apontar para banco de desenvolvimento/produção; abortar se `DATABASE_URL` não contiver identificador de teste.
    3. Casos: (a) isolamento de tenant em pets/anexos, (b) STAFF → 403 e papel autorizado → 200 em `change-plan`, (c) 400 em payload inválido, (d) 429 após exceder limite, (e) 401 em webhook sem assinatura.
    4. Script `test:e2e` funcional e documentado no README.
  </action>
  <verify>
    <automated>npm run test:e2e --prefix backend</automated>
  </verify>
  <acceptance_criteria>
    - Suíte e2e passa em ambiente limpo e não toca dados de desenvolvimento.
  </acceptance_criteria>
  <done>Base e2e real no backend.</done>
</task>

<task type="auto">
  <name>Task 9: Smoke e2e do frontend (Playwright) e CI</name>
  <read_first>frontend/package.json, .github/workflows/deploy.yml</read_first>
  <files>
    frontend/package.json
    frontend/playwright.config.ts
    frontend/e2e/
    .github/workflows/deploy.yml
  </files>
  <action>
    1. Instalar `@playwright/test` como devDependency e configurar `playwright.config.ts` (baseURL do dev server, 1 navegador no CI).
    2. Smoke tests: login; listagem e detalhe de pet com aba de anexos; acesso a `/billing`; STAFF não consegue acionar troca de plano (ou a UI reflete a restrição conforme a decisão aberta 1).
    3. Verificar se `deploy.yml` roda testes antes do deploy (hipótese não verificada). Se não rodar, **propor** (sem alterar o deploy automaticamente) um job de testes que bloqueie o deploy, e registrar a proposta no summary.
  </action>
  <verify>
    <automated>npm run build --prefix frontend</automated>
  </verify>
  <acceptance_criteria>
    - Smoke tests Playwright passam localmente; proposta de CI documentada.
  </acceptance_criteria>
  <done>Smoke e2e do frontend funcionando e CI avaliado.</done>
</task>

</tasks>

<verification>
<criteria>
- Todos os testes unitários do backend passam (`npm test --prefix backend`).
- Builds de produção do backend e frontend com exit code 0.
- `npm run test:e2e --prefix backend` e os smoke tests Playwright passam.
- Nenhuma migration destrutiva e nenhuma alteração em dados; novas variáveis de ambiente documentadas sem valores reais.
- 18-SUMMARY.md registra: controllers sem RBAC (backlog), decisão de proxy/storage do throttler, resultado da verificação do `deploy.yml` e respostas às decisões abertas.
</criteria>
</verification>

<must_haves>
- [x] RolesGuard/@Roles criados e `POST /billing/change-plan` protegido (STAFF → 403)
- [x] Validação de entrada escopada ao billing (class-validator), sem ValidationPipe global
- [x] RedisModule global e remoção de `require('ioredis')` por chamada
- [x] Throttler global com limites estritos em rotas sensíveis
- [x] Webhooks Meta e billing com assinatura HMAC, fail-closed
- [x] helmet e CORS restrito por CORS_ORIGINS
- [x] PetDetails.tsx modularizado sem regressão
- [x] e2e backend (supertest) e smoke Playwright passando
</must_haves>
