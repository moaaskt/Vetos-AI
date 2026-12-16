---
phase: 14B-interface-de-gerenciamento-de-vacinas
plan: "14B"
type: execute
wave: 1
depends_on: []
files_modified:
  - backend/src/vaccines/vaccines.controller.ts
  - backend/src/vaccines/vaccines.service.ts
  - backend/src/vaccines/vaccines.service.spec.ts
  - frontend/src/api/vaccines.ts
  - frontend/src/pages/VaccinesManagementPage.tsx
  - frontend/src/components/vaccines/VaccineRemindersQueue.tsx
  - frontend/src/components/vaccines/VaccineConversionStats.tsx
  - frontend/src/App.tsx
  - frontend/src/components/Layout.tsx
autonomous: true
requirements: ["REQ-VACCINE-QUEUE", "REQ-MANUAL-TRIGGER", "REQ-CONVERSION-STATS", "REQ-VACCINE-UI"]

must_haves:
  truths:
    - "O backend expõe endpoint GET /vaccines/reminders/upcoming listando doses D0, D-1, D-7 e atrasadas com status de envio."
    - "O backend expõe endpoint POST /vaccines/reminders/:id/trigger enfileirando lembretes manuais com registro em NotificationLog."
    - "O backend expõe endpoint GET /vaccines/analytics/conversion consolidando taxa de retorno e volume vacinal."
    - "O frontend exibe a fila de imunização com filtros visuais por janela de tempo e botões de disparo manual."
    - "O frontend exibe indicadores de conversão vacinal com suporte a temas claro e escuro."
  artifacts:
    - path: "backend/src/vaccines/vaccines.service.ts"
      provides: "Lógica de negócio para busca de doses futuras, disparo manual e cálculo de conversão"
    - path: "frontend/src/pages/VaccinesManagementPage.tsx"
      provides: "Painel unificado de gerenciamento operacional de vacinas da clínica"
    - path: "frontend/src/components/vaccines/VaccineRemindersQueue.tsx"
      provides: "Tabela de fila de lembretes com filtros de janela e acionamento de disparo"
    - path: "frontend/src/components/vaccines/VaccineConversionStats.tsx"
      provides: "Cards estatísticos de conversão vacinal e saúde preventiva"
---

<objective>
Implementar a interface de gerenciamento de vacinas e observabilidade operacional da imunização, fornecendo aos profissionais da clínica visão transparente sobre lembretes agendados, disparo manual imediato e indicadores de conversão vacinal.

Purpose: Reduzir a perda de pacientes por esquecimento vacinal, dar visibilidade ao motor da Phase 14A e permitir intervenções ativas da equipe clínica.
Output: Endpoints no backend (`/vaccines/reminders/*`, `/vaccines/analytics/conversion`), componentes de UI ricos no frontend e página de gestão integrada.
</objective>

<execution_context>
@~/.gemini/antigravity/gsd-core/workflows/execute-plan.md
@~/.gemini/antigravity/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@.planning/ROADMAP.md
@.planning/phases/14B-interface-de-gerenciamento-de-vacinas/14B-CONTEXT.md
@backend/src/vaccines/vaccines.service.ts
@backend/src/vaccines/vaccines.controller.ts
@backend/src/scheduler/scheduler.service.ts
@backend/src/notifications/notifications.service.ts
</context>

<tasks>

<task type="auto">
  <name>Task 1: Endpoints Backend de Fila de Lembretes e Disparo Manual</name>
  <read_first>backend/src/vaccines/vaccines.service.ts</read_first>
  <files>
    backend/src/vaccines/vaccines.service.ts
    backend/src/vaccines/vaccines.controller.ts
  </files>
  <action>
    1. No `VaccinesService`, implementar o método `getUpcomingReminders(clinicId: string, filter?: { window?: 'D0' | 'D-1' | 'D-7' | 'OVERDUE' | 'ALL'; search?: string })`:
       - Buscar vacinas (`VaccineRecord`) da clínica onde status seja `SCHEDULED` ou (`APPLIED` com `nextDoseDate` definido).
       - Calcular a janela temporal com base na data do vencimento em relação ao momento atual (UTC).
       - Fazer include do `pet` (com `client`) e das notificações associadas (`notificationLogs`).
       - Retornar objeto com dados estruturados da vacina, tutor, canal disponível e indicador de última notificação disparada.
    2. No `VaccinesService`, implementar o método `triggerManualReminder(clinicId: string, vaccineId: string, channels?: ('EMAIL' | 'WHATSAPP')[])`:
       - Validar se a vacina existe e pertence à `clinicId`.
       - Obter dados do tutor (`client.email` e `client.phone`).
       - Chamar `NotificationsService.enqueueNotification()` para os canais selecionados ou ativos com evento `VACCINE_REMINDER_DAY` (ou manual), passando `vaccineRecordId`.
       - Retornar sucesso e ID do log gerado.
    3. No `VaccinesController`, expor os endpoints protegidos por `JwtAuthGuard`:
       - `GET /vaccines/reminders/upcoming`
       - `POST /vaccines/reminders/:id/trigger`
  </action>
  <verify>
    <automated>npx jest src/vaccines/vaccines.service.spec.ts</automated>
  </verify>
  <acceptance_criteria>
    - Requisição para `GET /vaccines/reminders/upcoming` retorna a lista de doses com isolamento de tenant.
    - Requisição para `POST /vaccines/reminders/:id/trigger` valida tenant e enfileira notificação no BullMQ.
  </acceptance_criteria>
  <done>Endpoints de consulta e disparo de lembretes vacinais implementados no backend.</done>
</task>

<task type="auto">
  <name>Task 2: Endpoint Backend de Métricas de Conversão Vacinal</name>
  <read_first>backend/src/vaccines/vaccines.service.ts</read_first>
  <files>
    backend/src/vaccines/vaccines.service.ts
    backend/src/vaccines/vaccines.controller.ts
  </files>
  <action>
    1. No `VaccinesService`, implementar `getConversionAnalytics(clinicId: string, days = 30)`:
       - Calcular período de análise (últimos `days` dias).
       - Contabilizar total de notificações de vacinas enviadas pela clínica (`NotificationLog` com eventos `VACCINE_REMINDER_*` e status `SENT`).
       - Contabilizar total de doses aplicadas (`status = 'APPLIED'` e `updatedAt` no período).
       - Contabilizar vacinas atualmente vencidas sem aplicação (`OVERDUE`).
       - Calcular taxa de conversão estimada: percentual de lembretes enviados cujos pets receberam a aplicação de dose subsequente.
    2. No `VaccinesController`, expor o endpoint:
       - `GET /vaccines/analytics/conversion`
  </action>
  <verify>
    <automated>npx jest src/vaccines/vaccines.service.spec.ts</automated>
  </verify>
  <acceptance_criteria>
    - `GET /vaccines/analytics/conversion` retorna estatísticas consolidadas com isolamento multi-tenant garantido.
  </acceptance_criteria>
  <done>Endpoint de métricas de conversão vacinal implementado no backend.</done>
</task>

<task type="auto">
  <name>Task 3: Testes Unitários de Backend para Fila e Métricas de Vacinas</name>
  <read_first>backend/src/vaccines/vaccines.service.spec.ts</read_first>
  <files>
    backend/src/vaccines/vaccines.service.spec.ts
  </files>
  <action>
    1. Adicionar testes unitários em `backend/src/vaccines/vaccines.service.spec.ts` cobrindo:
       - `getUpcomingReminders`: filtragem por janelas D0, D-1, D-7 e overdue, respeitando `clinicId`.
       - `triggerManualReminder`: sucesso no enfileiramento, lançamento de exceção se vacina não pertencer à clínica, e validação de contatos do tutor.
       - `getConversionAnalytics`: agregação de dados e cálculo percentual correto.
  </action>
  <verify>
    <automated>npm test -- vaccines.service.spec.ts</automated>
  </verify>
  <acceptance_criteria>
    - Todos os testes unitários do `VaccinesService` executam com 100% de aprovação.
  </acceptance_criteria>
  <done>Cobertura de testes para as novas funcionalidades de vacina garantida.</done>
</task>

<task type="auto">
  <name>Task 4: Frontend API e Camada de Integração de Vacinas</name>
  <read_first>frontend/src/lib/api.ts</read_first>
  <files>
    frontend/src/api/vaccines.ts
  </files>
  <action>
    1. Criar o módulo `frontend/src/api/vaccines.ts`:
       - Definir tipos TypeScript: `UpcomingVaccineReminder`, `VaccineConversionStats`, `RemindersFilterParams`.
       - Implementar métodos:
         - `vaccinesApi.getUpcomingReminders(params)`
         - `vaccinesApi.triggerReminder(id, channels)`
         - `vaccinesApi.getConversionStats(days)`
  </action>
  <verify>
    <automated>npm run build --prefix frontend</automated>
  </verify>
  <acceptance_criteria>
    - O arquivo `frontend/src/api/vaccines.ts` é criado com tipagem estrita e constrói sem erros no build do TypeScript.
  </acceptance_criteria>
  <done>Camada de API cliente de vacinas implementada.</done>
</task>

<task type="auto">
  <name>Task 5: Componente de Tabela e Fila de Lembretes (VaccineRemindersQueue)</name>
  <read_first>frontend/src/pages/settings/VaccineProtocolsPage.tsx</read_first>
  <files>
    frontend/src/components/vaccines/VaccineRemindersQueue.tsx
  </files>
  <action>
    1. Criar `frontend/src/components/vaccines/VaccineRemindersQueue.tsx`:
       - Barra de filtros: botões de filtro rápido (`Todas`, `D0 - Hoje`, `D-1 - Amanhã`, `D-7 - Próximos 7 dias`, `Atrasadas`) e campo de busca por nome do pet/tutor.
       - Tabela responsiva com colunas:
         - Pet & Espécie
         - Tutor & Contatos (Telefone/WhatsApp e E-mail com badges de disponibilidade)
         - Vacina & Dose
         - Vencimento / Janela (com badge colorido indicativo)
         - Último Envio (Data e canal utilizado)
         - Ação: Botão "Disparar Lembrete" com indicador de loading.
       - Modal ou popover rápido de confirmação de canais de envio antes do disparo manual.
       - Notificação Toast de sucesso ou erro.
  </action>
  <verify>
    <automated>npm run build --prefix frontend</automated>
  </verify>
  <acceptance_criteria>
    - Componente renderiza filtros dinâmicos e permite acionar o disparo manual com feedback visual ao usuário.
  </acceptance_criteria>
  <done>Componente da fila de lembretes vacinais construído e estilizado.</done>
</task>

<task type="auto">
  <name>Task 6: Componente de Indicadores de Conversão (VaccineConversionStats)</name>
  <read_first>frontend/src/pages/Analytics.tsx</read_first>
  <files>
    frontend/src/components/vaccines/VaccineConversionStats.tsx
  </files>
  <action>
    1. Criar `frontend/src/components/vaccines/VaccineConversionStats.tsx`:
       - Cards de KPI:
         - Doses Aplicadas no Mês (com ícone e badge de tendência)
         - Lembretes Notificados (E-mail e WhatsApp Meta Cloud API)
         - Taxa de Retorno Vacinal (percentual de conversão com barra de progresso visual)
         - Vacinas em Atraso Crítico (alerta em destaque)
       - Seletor de período (últimos 30 dias / 90 dias).
       - Estilização com design system *"The Clinical Sanctuary"* (OKLCH, Dark/Light Mode nativo).
  </action>
  <verify>
    <automated>npm run build --prefix frontend</automated>
  </verify>
  <acceptance_criteria>
    - Cards de estatísticas exibem valores calculados e adaptam-se aos temas claro e escuro.
  </acceptance_criteria>
  <done>Componente de métricas de imunização implementado.</done>
</task>

<task type="auto">
  <name>Task 7: Página Unificada de Gestão de Vacinas e Navegação</name>
  <read_first>frontend/src/App.tsx</read_first>
  <files>
    frontend/src/pages/VaccinesManagementPage.tsx
    frontend/src/App.tsx
    frontend/src/components/Layout.tsx
  </files>
  <action>
    1. Criar a página principal `frontend/src/pages/VaccinesManagementPage.tsx`:
       - Header com título "Gestão de Imunização e Vacinas", descrição e botão de atalho para "Cadastrar Protocolo".
       - Abas de navegação interna:
         - Aba 1: "Lembretes & Disparos" (renderiza `VaccineRemindersQueue` e resumo de métricas).
         - Aba 2: "Métricas & Conversão" (renderiza `VaccineConversionStats` detalhado).
         - Aba 3: "Protocolos Vacinais" (reutiliza o conteúdo de protocolos para visão centralizada).
    2. Em `frontend/src/App.tsx`:
       - Registrar a rota protegida `/vaccines` apontando para `VaccinesManagementPage` (lazy-loaded).
    3. Em `frontend/src/components/Layout.tsx`:
       - Adicionar item de menu "Vacinas" com ícone `Syringe` na sidebar principal para acesso direto dos veterinários.
  </action>
  <verify>
    <automated>npm run build --prefix frontend</automated>
  </verify>
  <acceptance_criteria>
    - Rota `/vaccines` acessível no frontend dentro do layout administrativo protegido.
    - Menu lateral contém o link direto "Vacinas".
  </acceptance_criteria>
  <done>Página unificada de vacinas integrada na navegação da aplicação.</done>
</task>

<task type="auto">
  <name>Task 8: Validação Integrada e Build de Produção</name>
  <read_first>package.json</read_first>
  <files>
    backend/src/vaccines/vaccines.service.ts
    frontend/src/pages/VaccinesManagementPage.tsx
  </files>
  <action>
    1. Executar a suíte completa de testes unitários do backend: `npm test` no diretório `backend`.
    2. Validar compilação do backend: `npm run build` no diretório `backend`.
    3. Validar compilação e bundle do frontend: `npm run build` no diretório `frontend`.
    4. Garantir 0 erros de lint ou tipagem TypeScript.
  </action>
  <verify>
    <automated>npm test --prefix backend</automated>
    <automated>npm run build --prefix backend</automated>
    <automated>npm run build --prefix frontend</automated>
  </verify>
  <acceptance_criteria>
    - Todos os testes passam (100% green).
    - Ambos os builds de produção encerram com exit code 0.
  </acceptance_criteria>
  <done>Phase 14B validada tecnicamente de ponta a ponta.</done>
</task>

</tasks>

<verification>
<criteria>
- A tela de gerenciamento de vacinas permite visualizar a fila de lembretes D0, D-1, D-7 e overdue.
- O botão de disparo manual enfileira lembretes via BullMQ registrando log auditável.
- As métricas de conversão vacinal são calculadas e exibidas no frontend com fidelidade ao tema.
- Todos os builds e testes unitários do projeto passam com zero falhas.
</criteria>
</verification>

<must_haves>
- [x] Endpoints backend de consulta de lembretes futuros e métricas de conversão
- [x] Endpoint backend de disparo manual de lembrete com validação multi-tenant
- [x] Testes unitários do backend cobrindo novas regras de vacinas
- [x] Camada de API frontend em `frontend/src/api/vaccines.ts`
- [x] Tabela interativa da fila de vacinas com filtros de janelas D0, D-1, D-7
- [x] Painel de métricas de conversão vacinal e saúde preventiva
- [x] Página unificada `VaccinesManagementPage` registrada na rota `/vaccines` e na sidebar
- [x] Builds de produção do backend e frontend com 100% de sucesso
</must_haves>
