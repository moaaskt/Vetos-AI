# Phase 15: Faturamento SaaS & Controle de Limites (Billing) - Context

**Gathered:** 2026-10-14  
**Status:** Ready for planning  

<domain>
## Phase Boundary

Estruturar o motor de monetização SaaS e governança de consumo do VetOS AI, garantindo:
1. **Controle Estrito de Limites (Plan Enforcement & Quotas)**: Validação em tempo real das cotas de uso contratadas pela clínica:
   - Limite de profissionais na equipe (`maxStaffSeats`).
   - Limite mensal de disparos de notificações WhatsApp / E-mail (`maxNotifications`).
   - Limite de armazenamento de arquivos e anexos clínicos (`maxStorage` em MB).
2. **Painel de Consumo & Faturamento (Tenant Billing UI)**: Visibilidade para o administrador da clínica sobre seu plano ativo, porcentagem consumida de cada recurso com barras de progresso, alertas visuais ao se aproximar de 100%, e histórico de planos.
3. **Gestão e Upgrade de Assinatura (SaaS Subscription Management)**:
   - Listagem dos planos oficiais do VetOS AI (`Starter`, `Professional`, `Enterprise`).
   - Fluxo de solicitação/simulação de upgrade/downgrade de plano e suporte a faturamento com integração arquiteturalmente preparada para Webhooks de gateways de pagamento (ex: Asaas / Stripe).
4. **Governança Super Admin**: Gestão de planos e visualização centralizada das assinaturas das clínicas pelo SuperAdmin.

</domain>

<decisions>
## Implementation Decisions

### D-01: Arquitetura de Módulo `BillingModule` no Backend
- Criar o módulo dedicado `backend/src/billing/`:
  - `BillingService`:
    - `getClinicUsage(clinicId: string)`: Agrega o consumo real atual da clínica versus limites contratados:
      - Membros ativos: `prisma.user.count({ where: { clinicId } })`.
      - Notificações no mês corrente: `prisma.notificationLog.count({ where: { clinicId, status: 'SENT', createdAt: { gte: startOfMonth } } })`.
      - Armazenamento em disco/anexos: `prisma.clinicalAttachment.aggregate({ where: { clinicId }, _sum: { fileSize: true } })` convertido para MB.
    - `getClinicSubscription(clinicId: string)`: Retorna os dados da assinatura ativa (`ClinicSubscription`), plano vinculado (`Plan`) e eventuais limites customizados (`customMaxStaffSeats`, `customMaxNotifications`, etc.).
    - `getAvailablePlans()`: Retorna os planos SaaS disponíveis no sistema com limites, preços e features.
    - `changePlan(clinicId: string, planId: string)`: Permite alterar o plano da clínica (upgrade/downgrade).
  - `BillingController`:
    - `GET /billing/subscription`: Retorna assinatura e uso atual da clínica logada (`@CurrentUser()`).
    - `GET /billing/plans`: Lista os planos públicos disponíveis.
    - `POST /billing/change-plan`: Atualiza ou solicita alteração de plano da clínica.
    - `POST /billing/webhook`: Endpoint público protegido por assinatura/secret preparado para receber eventos de pagamento de gateway.

### D-02: Guards e Validações de Quota (Limit Enforcement)
- Implementar `PlanLimitsService` (ou métodos dedicados) com verificações transacionais:
  - `checkStaffSeatsLimit(clinicId)`: Executado ao criar/convidar usuários (`UsersService`). Se `totalUsers >= maxSeats`, lança `ForbiddenException('Limite de membros do plano atingido. Faça upgrade para adicionar mais profissionais.')`.
  - `checkNotificationsLimit(clinicId)`: Executado no `NotificationsService.enqueueNotification()`. Se os envios do mês corrente atingirem `maxNotifications`, lança `ForbiddenException('Cota mensal de notificações atingida para esta clínica.')`.
  - `checkStorageLimit(clinicId, additionalBytes)`: Executado no `ClinicalAttachmentsService.create()`. Se o armazenamento atual somado ao arquivo exceder `maxStorage`, lança `ForbiddenException('Limite de armazenamento do plano atingido.')`.

### D-03: Localização e Experiência no Frontend (Tenant Billing UI)
- Centralizar o faturamento e cotas na página dedicada `frontend/src/pages/billing/BillingPage.tsx` acessível via rota `/billing` e link no menu lateral / configurações.
- Componentes modulares:
  - `SubscriptionPlanCard.tsx`: Detalhes do plano atual (Status ativo, renovação, benefícios).
  - `ResourceUsageMeter.tsx`: Cards visuais com barras de progresso (OKLCH, verde/âmbar/vermelho) para Equipe, Notificações e Armazenamento.
  - `PlanComparisonModal.tsx` ou tabela de planos: Comparativo dos planos `Starter`, `Professional` e `Enterprise` com botão de ação direta ("Mudar para este plano").
  - Atualização do card "Faturamento & Assinatura" em `frontend/src/pages/settings/SettingsPage.tsx` para direcionar a `/billing`.

### D-04: Multi-Tenant & Governança de Planos
- Garantir que cada clínica (`Clinic`) possua obrigatoriamente uma `ClinicSubscription`. Caso não possua, o `BillingService` cria automaticamente vinculando ao plano padrão `Starter`.
- Isolamento total entre clínicas nas métricas de consumo e limites.
</decisions>
