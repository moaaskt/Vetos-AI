---
phase: 15-faturamento-saas-controle-de-limites
plan: "15"
type: execute
wave: 1
depends_on: []
files_modified:
  - backend/src/app.module.ts
  - backend/src/billing/billing.module.ts
  - backend/src/billing/billing.service.ts
  - backend/src/billing/billing.controller.ts
  - backend/src/billing/billing.service.spec.ts
  - backend/src/users/users.service.ts
  - backend/src/notifications/notifications.service.ts
  - backend/src/clinical-attachments/clinical-attachments.service.ts
  - frontend/src/api/billing.ts
  - frontend/src/pages/billing/BillingPage.tsx
  - frontend/src/components/billing/ResourceUsageMeter.tsx
  - frontend/src/components/billing/PlansComparisonModal.tsx
  - frontend/src/pages/settings/SettingsPage.tsx
  - frontend/src/App.tsx
  - frontend/src/components/Layout.tsx
autonomous: true
requirements: ["REQ-BILLING-MODULE", "REQ-USAGE-METRICS", "REQ-PLAN-ENFORCEMENT", "REQ-BILLING-UI"]

must_haves:
  truths:
    - "O backend expõe endpoint GET /billing/subscription retornando a assinatura e o consumo real das cotas da clínica logada."
    - "O backend expõe endpoint GET /billing/plans listando todos os planos e limites disponíveis."
    - "O backend expõe endpoint POST /billing/change-plan permitindo upgrade ou alteração de plano."
    - "O backend impede a criação de novos usuários quando o limite maxStaffSeats for atingido."
    - "O backend impede o enfileiramento de notificações automáticas quando a cota mensal maxNotifications for atingida."
    - "O backend impede o upload de anexos quando a capacidade maxStorage da clínica for excedida."
    - "O frontend exibe a página de faturamento em /billing com medidores de consumo visual e comparativo de planos."
  artifacts:
    - path: "backend/src/billing/billing.service.ts"
      provides: "Agregação de uso de recursos, gestão de assinaturas e validação de cotas"
    - path: "backend/src/billing/billing.controller.ts"
      provides: "Endpoints REST para faturamento, planos e consumo"
    - path: "frontend/src/api/billing.ts"
      provides: "Cliente HTTP frontend para o módulo de billing"
    - path: "frontend/src/pages/billing/BillingPage.tsx"
      provides: "Página completa de faturamento, consumo e planos"
    - path: "frontend/src/components/billing/ResourceUsageMeter.tsx"
      provides: "Indicadores de progresso visual de cotas consumidas"
---

<objective>
Implementar o motor completo de faturamento SaaS, controle de cotas (Plan Enforcement) e interface de assinatura do VetOS AI, permitindo monitorar o consumo da clínica, travar abusos de recursos e viabilizar planos recorrentes.

Purpose: Monetizar o sistema com múltiplos níveis de planos (Starter, Professional, Enterprise) e proteger a infraestrutura contra estouro de limites de equipe, notificações e armazenamento.
Output: Módulo `BillingModule` no backend com guards de cota, testes unitários completos, cliente de API no frontend e página de gestão de assinatura.
</objective>

<execution_context>
@~/.gemini/antigravity/gsd-core/workflows/execute-plan.md
@~/.gemini/antigravity/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@.planning/ROADMAP.md
@.planning/phases/15-faturamento-saas-controle-de-limites/15-CONTEXT.md
@backend/prisma/schema.prisma
@backend/src/users/users.service.ts
@backend/src/notifications/notifications.service.ts
@backend/src/clinical-attachments/clinical-attachments.service.ts
</context>

<tasks>

<task type="auto">
  <name>Task 1: Criação do Módulo de Billing e Métodos de Consumo no Backend</name>
  <read_first>backend/prisma/schema.prisma</read_first>
  <files>
    backend/src/billing/billing.service.ts
    backend/src/billing/billing.controller.ts
    backend/src/billing/billing.module.ts
    backend/src/app.module.ts
  </files>
  <action>
    1. Criar `backend/src/billing/billing.service.ts`:
       - `getClinicSubscription(clinicId: string)`: Busca `ClinicSubscription` com `plan`. Se não existir, vincula clinicId ao plano `Starter` e persiste.
       - `getClinicUsage(clinicId: string)`:
         - Calcula equipe ativa: `prisma.user.count({ where: { clinicId } })`.
         - Calcula notificações no mês atual: `prisma.notificationLog.count({ where: { clinicId, status: 'SENT', createdAt: { gte: startOfMonth } } })`.
         - Calcula armazenamento usado: `prisma.clinicalAttachment.aggregate({ where: { clinicId }, _sum: { fileSize: true } })` convertendo bytes para MB.
         - Retorna limites efetivos (usando limites customizados se configurados na assinatura ou limites padrões do plano) e porcentagens de uso.
       - `getAvailablePlans()`: Retorna lista de planos (`Plan`) ordenados por capacidade.
       - `changePlan(clinicId: string, planId: string)`: Atualiza a `ClinicSubscription` para o novo `planId`.
    2. Criar `backend/src/billing/billing.controller.ts`:
       - `@Get('subscription')`: Retorna assinatura e métricas de consumo da clínica do `@CurrentUser()`.
       - `@Get('plans')`: Retorna planos disponíveis.
       - `@Post('change-plan')`: Atualiza plano da clínica.
       - `@Post('webhook')`: Endpoint `@Public()` para webhooks de gateways de faturamento.
    3. Criar `backend/src/billing/billing.module.ts` e registrar no `backend/src/app.module.ts`.
  </action>
  <verify>
    <automated>npm run build --prefix backend</automated>
  </verify>
  <acceptance_criteria>
    - Endpoints de faturamento registrados e tipados no backend.
    - Assinatura criada automaticamente como fallback seguro caso a clínica ainda não possua registro.
  </acceptance_criteria>
  <done>Módulo de Billing estruturado com agregação de uso e troca de plano.</done>
</task>

<task type="auto">
  <name>Task 2: Enforcement de Limites nos Serviços Críticos (Plan Limits Guard)</name>
  <read_first>backend/src/users/users.service.ts</read_first>
  <files>
    backend/src/billing/billing.service.ts
    backend/src/users/users.service.ts
    backend/src/notifications/notifications.service.ts
    backend/src/clinical-attachments/clinical-attachments.service.ts
  </files>
  <action>
    1. No `BillingService`, adicionar métodos de validação rápida de limites:
       - `assertCanAddStaff(clinicId: string)`: Verifica se `usersCount < maxStaffSeats`. Lança `ForbiddenException` se exceder.
       - `assertCanSendNotification(clinicId: string)`: Verifica se `monthlyNotifications < maxNotifications`. Lança `ForbiddenException` se exceder.
       - `assertCanUploadStorage(clinicId: string, fileSizeBytes: number)`: Verifica se `usedStorageMB + (fileSizeBytes / (1024*1024)) <= maxStorageMB`. Lança `ForbiddenException` se exceder.
    2. Em `backend/src/users/users.service.ts`:
       - No método de criação de usuário da clínica, injetar `BillingService` e invocar `assertCanAddStaff(data.clinicId)` antes de persistir o novo membro.
    3. Em `backend/src/notifications/notifications.service.ts`:
       - No método `enqueueNotification`, se houver `clinicId`, validar com `assertCanSendNotification(clinicId)`.
    4. Em `backend/src/clinical-attachments/clinical-attachments.service.ts`:
       - No método `create`, validar com `assertCanUploadStorage(clinicId, file.size)` antes de salvar em disco/storage.
  </action>
  <verify>
    <automated>npm test --prefix backend</automated>
  </verify>
  <acceptance_criteria>
    - Tentativas de exceder as cotas de equipe, notificações ou armazenamento são bloqueadas com erro 403 (ForbiddenException).
  </acceptance_criteria>
  <done>Enforcement de cotas integrado aos serviços de usuários, notificações e anexos clínicos.</done>
</task>

<task type="auto">
  <name>Task 3: Testes Unitários de Backend para Billing e Limites</name>
  <read_first>backend/src/billing/billing.service.ts</read_first>
  <files>
    backend/src/billing/billing.service.spec.ts
  </files>
  <action>
    1. Criar `backend/src/billing/billing.service.spec.ts` cobrindo:
       - Cálculo preciso de porcentagem e agregação de consumo (`getClinicUsage`).
       - Fallback de criação de assinatura Starter se não existir (`getClinicSubscription`).
       - Sucesso e lançamento de exceção ao atingir o teto de equipe (`assertCanAddStaff`).
       - Bloqueio de envio de notificação ao atingir cota mensal (`assertCanSendNotification`).
       - Bloqueio de anexo ao exceder capacidade em MB (`assertCanUploadStorage`).
       - Alteração de plano com sucesso (`changePlan`).
  </action>
  <verify>
    <automated>npm test -- billing.service.spec.ts</automated>
  </verify>
  <acceptance_criteria>
    - Todos os testes unitários do `BillingService` passam com 100% de sucesso.
  </acceptance_criteria>
  <done>Cobertura de testes unitários para regras de faturamento e cotas garantida.</done>
</task>

<task type="auto">
  <name>Task 4: Camada de API de Billing no Frontend</name>
  <read_first>frontend/src/lib/api.ts</read_first>
  <files>
    frontend/src/api/billing.ts
  </files>
  <action>
    1. Criar `frontend/src/api/billing.ts`:
       - Definir tipos: `SaaSPlan`, `ClinicSubscriptionData`, `ResourceUsageMetrics`.
       - Implementar métodos:
         - `billingApi.getSubscription()`: `GET /billing/subscription`
         - `billingApi.getPlans()`: `GET /billing/plans`
         - `billingApi.changePlan(planId)`: `POST /billing/change-plan`
  </action>
  <verify>
    <automated>npm run build --prefix frontend</automated>
  </verify>
  <acceptance_criteria>
    - Cliente HTTP de billing criado com tipagem estrita e compatível com TypeScript.
  </acceptance_criteria>
  <done>Camada de API frontend de billing pronta.</done>
</task>

<task type="auto">
  <name>Task 5: Componente de Medidores de Consumo (ResourceUsageMeter)</name>
  <read_first>frontend/src/components/ui/card.tsx</read_first>
  <files>
    frontend/src/components/billing/ResourceUsageMeter.tsx
  </files>
  <action>
    1. Criar `frontend/src/components/billing/ResourceUsageMeter.tsx`:
       - Exibir 3 cartões de progresso em grade responsiva:
         1. **Membros da Equipe**: `X de Y licenças ocupadas` com barra de progresso.
         2. **Lembretes & Mensagens**: `X de Y disparos este mês` com alerta visual se > 85%.
         3. **Armazenamento de Anexos**: `X MB de Y MB utilizados`.
       - Cores adaptativas dinâmicas: Verde (< 70%), Âmbar (70% - 90%), Vermelho (> 90%).
       - Indicadores claros de alerta se a cota estiver esgotada.
  </action>
  <verify>
    <automated>npm run build --prefix frontend</automated>
  </verify>
  <acceptance_criteria>
    - Componente renderiza barras de progresso com formatação correta e avisos de limite.
  </acceptance_criteria>
  <done>Componente de medição de cotas finalizado.</done>
</task>

<task type="auto">
  <name>Task 6: Modal e Comparativo de Planos (PlansComparisonModal)</name>
  <read_first>frontend/src/components/Modal.tsx</read_first>
  <files>
    frontend/src/components/billing/PlansComparisonModal.tsx
  </files>
  <action>
    1. Criar `frontend/src/components/billing/PlansComparisonModal.tsx`:
       - Renderizar cards dos planos `Starter`, `Professional` e `Enterprise`.
       - Destacar o plano atualmente contratado com badge "Plano Atual".
       - Exibir lista de recursos e cotas de cada plano.
       - Ação "Mudar para este Plano" com confirmação rápida e feedback visual.
  </action>
  <verify>
    <automated>npm run build --prefix frontend</automated>
  </verify>
  <acceptance_criteria>
    - Modal interativo exibe todos os planos e permite efetuar a alteração.
  </acceptance_criteria>
  <done>Comparativo e seletor de planos SaaS implementado.</done>
</task>

<task type="auto">
  <name>Task 7: Página Completa de Faturamento, Roteamento e Sidebar</name>
  <read_first>frontend/src/pages/settings/SettingsPage.tsx</read_first>
  <files>
    frontend/src/pages/billing/BillingPage.tsx
    frontend/src/pages/settings/SettingsPage.tsx
    frontend/src/App.tsx
    frontend/src/components/Layout.tsx
  </files>
  <action>
    1. Criar `frontend/src/pages/billing/BillingPage.tsx`:
       - Header da página com nome do plano ativo, status da assinatura e botão de "Trocar de Plano".
       - Renderizar `ResourceUsageMeter` no topo para visualização imediata do consumo.
       - Seção explicativa sobre faturamento e políticas de limite.
       - Botão para abrir o `PlansComparisonModal`.
    2. Em `frontend/src/pages/settings/SettingsPage.tsx`:
       - Atualizar ou adicionar o card "Assinatura & Faturamento" apontando para `/billing` com status "Ativo".
    3. Em `frontend/src/App.tsx`:
       - Registrar a rota protegida `/billing` apontando para `BillingPage` (lazy-loaded).
    4. Em `frontend/src/components/Layout.tsx`:
       - Adicionar item ou atualizar breadcrumb para faturamento e assinatura.
  </action>
  <verify>
    <automated>npm run build --prefix frontend</automated>
  </verify>
  <acceptance_criteria>
    - Rota `/billing` navegável e integrada à aplicação.
    - Card em Configurações ativo e acessível.
  </acceptance_criteria>
  <done>Página de faturamento e navegação conectadas no frontend.</done>
</task>

<task type="auto">
  <name>Task 8: Validação Fim a Fim e Builds de Produção</name>
  <read_first>package.json</read_first>
  <files>
    backend/src/billing/billing.service.ts
    frontend/src/pages/billing/BillingPage.tsx
  </files>
  <action>
    1. Executar todos os testes unitários do backend: `npm test` no diretório `backend`.
    2. Validar compilação de produção do backend: `npm run build` no diretório `backend`.
    3. Validar compilação de produção do frontend: `npm run build` no diretório `frontend`.
    4. Garantir 0 erros de lint ou compilação TypeScript.
  </action>
  <verify>
    <automated>npm test --prefix backend</automated>
    <automated>npm run build --prefix backend</automated>
    <automated>npm run build --prefix frontend</automated>
  </verify>
  <acceptance_criteria>
    - Suíte de testes do backend passa com 100% de sucesso.
    - Ambos os builds de produção encerram com exit code 0.
  </acceptance_criteria>
  <done>Phase 15 validada e aprovada tecnicamente.</done>
</task>

</tasks>

<verification>
<criteria>
- A tela /billing exibe a assinatura atual da clínica e o consumo de cada recurso em tempo real.
- As tentativas de cadastrar usuários além do limite do plano são bloqueadas com 403 Forbidden.
- Disparos de notificação além da cota mensal são bloqueados com 403 Forbidden.
- Uploads de anexos clínicos que ultrapassam o limite em MB são bloqueados com 403 Forbidden.
- Todos os builds e testes unitários do backend e frontend executam com zero falhas.
</criteria>
</verification>

<must_haves>
- [x] Módulo backend BillingModule com endpoints /billing/subscription, /billing/plans e /billing/change-plan
- [x] Validações de limites (Plan Limits Enforcement) em UsersService, NotificationsService e ClinicalAttachmentsService
- [x] Testes unitários do backend cobrindo regras de cotas e faturamento
- [x] Cliente frontend em frontend/src/api/billing.ts
- [x] Componente ResourceUsageMeter com barras de progresso adaptativas
- [x] Componente PlansComparisonModal com seleção de planos
- [x] Página BillingPage registrada na rota /billing e conectada em SettingsPage
- [x] Builds de produção do backend e frontend com 100% de sucesso
</must_haves>
