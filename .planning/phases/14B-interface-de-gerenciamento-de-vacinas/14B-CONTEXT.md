# Phase 14B: Interface de Gerenciamento de Vacinas (Frontend UI) - Context

**Gathered:** 2026-10-14  
**Status:** Ready for planning  

<domain>
## Phase Boundary

Fornecer ao administrador e equipe da clínica veterinária controle visual, rastreabilidade e capacidade de intervenção manual sobre o motor automático de imunização e lembretes de vacinas do VetOS AI.

Esta fase integra:
1. **O Motor de Vacinas (Phase 14A)**: O `SchedulerService` diário (02:00) com janelas UTC-safe de cálculo para D0 (Hoje), D-1 (Amanhã) e D-7 (7 dias) e deduplicação por `vaccineRecordId`.
2. **A Infraestrutura Oficial de Mensageria (Phase 4 Wave 3)**: Disparo assíncrono via fila BullMQ para canais Email (SMTP) e WhatsApp Oficial (Meta WhatsApp Cloud API v20.0), registrando logs auditáveis em `NotificationLog`.
3. **Protocolos Vacinais Existentes**: Gerenciamento e aplicação de protocolos por espécie (`VaccineProtocol` e `VaccineProtocolDose`).
4. **Métricas de Conversão e Saúde Preventiva**: Visibilidade sobre doses notificadas versus doses efetivamente aplicadas e retorno de tutores à clínica.

</domain>

<decisions>
## Implementation Decisions

### Arquitetura de Endpoints no Backend
- **D-01: Endpoints dedicados no módulo `Vaccines`**:
  - `GET /vaccines/reminders/upcoming`: Consulta de doses com vencimento próximo (D0, D-1, D-7, atrasadas ou janela customizada) com paginação e busca por pet/tutor. Retorna se a dose já foi notificada recentemente via `NotificationLog`.
  - `POST /vaccines/reminders/:id/trigger`: Disparo manual imediato de lembrete para uma vacina específica. Enfileira a notificação via `NotificationsService.enqueueNotification()` para os canais ativos (Email e/ou WhatsApp Meta Cloud API), atualizando ou criando o `NotificationLog`.
  - `GET /vaccines/analytics/conversion`: Consolidador de indicadores de imunização dos últimos 30/90 dias (total de vacinas notificadas, total de doses aplicadas, vacinas em atraso e taxa de retorno/conversão).

### Localização e Navegação no Frontend
- **D-02: Hub Unificado de Imunização**:
  - A interface de gerenciamento será centralizada em uma página de alta produtividade: `frontend/src/pages/VaccinesManagementPage.tsx`.
  - Integrada com as rotas administrativas em `/vaccines` (ou com navegação fluida em `/settings/vaccines`), organizando em abas ou seções claras:
    1. **Fila de Lembretes & Disparos**: Listagem operacional das vacinas nas janelas D0, D-1 e D-7 com ações de disparo manual.
    2. **Métricas de Conversão**: KPIs de retorno vacinal e saúde preventiva.
    3. **Protocolos Vacinais**: CRUD de protocolos por espécie (incorporando a funcionalidade de `VaccineProtocolsPage.tsx`).

### Visualização Operacional da Fila de Vacinas
- **D-03: Badges visuais e filtros rápidos por janela**:
  - `D0 (Hoje)`: Badge âmbar/vermelho pulsante de prioridade imediata.
  - `D-1 (Amanhã)`: Badge azul informativo.
  - `D-7 (Próxima Semana)`: Badge roxo/neutro de planejamento.
  - `Atrasadas (Vencidas)`: Badge destrutivo para pacientes com imunização em risco.
  - Exibição direta do tutor, telefone/WhatsApp, e-mail e última notificação enviada (data e status).

### Disparo Manual Imediato
- **D-04: Acionamento rápido com proteção anti-flood**:
  - Botão "Disparar Lembrete Agora" na linha da tabela.
  - Modal ou confirmação direta rápida com seleção de canal (E-mail ou WhatsApp oficial Meta).
  - Feedback visual imediato com estado de carregamento e Toast de confirmação.

### Métricas e Observabilidade de Conversão
- **D-05: Painel de Indicadores de Retorno**:
  - Total de Doses Aplicadas no Mês.
  - Total de Lembretes Notificados.
  - Taxa de Conversão Vacinal: cálculo percentual das vacinas que receberam lembrete e cujo status passou para `APPLIED` dentro da janela.
  - Pacientes em Atraso Crítico (> 15 dias sem retorno após o vencimento).

### the agent's Discretion
- Estruturação dos componentes visuais em subpastas (`frontend/src/components/vaccines/`).
- Design consistente com o padrão *"The Clinical Sanctuary"* (Tailwind CSS v4, suporte estrito a Dark/Light Mode, sem bibliotecas pesadas de terceiros).
- Estratégia de caching local ou refetch automático com React state/hooks.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before implementing:**

### Dependência Direta — Phase 14A (Motor de Vacinas)
- `backend/src/scheduler/scheduler.service.ts`: Lógica das janelas D0, D-1, D-7 UTC-safe e deduplicação por `vaccineRecordId`.
- `backend/src/vaccines/vaccines.service.ts`: CRUD de vacinas, aplicação de doses agendadas e emissão de certificados.
- `backend/prisma/schema.prisma`: Modelos `VaccineRecord`, `VaccineProtocol`, `VaccineProtocolDose` e relação com `NotificationLog`.

### Dependência Direta — Phase 4 (Infraestrutura de Notificações)
- `backend/src/notifications/notifications.service.ts`: Enfileiramento de jobs no BullMQ (`enqueueNotification`).
- `backend/src/notifications/providers/meta-cloud-api.provider.ts`: Provedor oficial da Meta WhatsApp Cloud API.
- `backend/src/notifications/providers/smtp.provider.ts`: Provedor SMTP de e-mails.
- `backend/src/notifications/notifications.processor.ts`: Processador com substituição de variáveis `{{clientName}}`, `{{petName}}`, `{{vaccineName}}`, `{{nextDoseDate}}`.

</canonical_refs>
