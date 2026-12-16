---
phase: 17-ia-assistente
plan: "17"
type: execute
waves:
  - wave: 1
    description: "Backend: Módulo de IA, GroqService, LGPD Sanitizer, Reengajamento, Copilot de Anamnese e Preditor de No-Show"
  - wave: 2
    description: "Frontend & UI: Assistente de Anamnese no Prontuário, Badges de No-Show na Agenda e Painel de Reengajamento"
depends_on: [15, 18]
files_modified:
  - backend/src/app.module.ts
  - backend/src/ai/ai.module.ts
  - backend/src/ai/groq.service.ts
  - backend/src/ai/prompt-sanitizer.service.ts
  - backend/src/ai/reengagement.service.ts
  - backend/src/ai/clinical-copilot.service.ts
  - backend/src/ai/no-show-predictor.service.ts
  - backend/src/ai/ai.controller.ts
  - backend/src/ai/dto/anamnesis-prompt.dto.ts
  - backend/src/ai/groq.service.spec.ts
  - backend/src/ai/prompt-sanitizer.service.spec.ts
  - backend/src/ai/clinical-copilot.service.spec.ts
  - backend/src/ai/no-show-predictor.service.spec.ts
  - backend/src/scheduler/scheduler.service.ts
  - backend/prisma/schema.prisma
  - frontend/src/lib/api.ts
  - frontend/src/components/clinical/AnamnesisCopilotModal.tsx
  - frontend/src/pages/PetDetails.tsx
  - frontend/src/pages/Appointments.tsx
  - frontend/src/components/appointments/NoShowRiskBadge.tsx
autonomous: true
requirements:
  - REQ-AI-GROQ-MODULE
  - REQ-AI-LGPD-SANITIZER
  - REQ-AI-REENGAGEMENT
  - REQ-AI-CLINICAL-COPILOT
  - REQ-AI-NOSHOW-PREDICTOR
  - REQ-AI-FRONTEND-UI

must_haves:
  truths:
    - "O backend expõe o módulo isolado AiModule injetando o GroqService com suporte a chave central via GROQ_API_KEY e credenciais por tenant."
    - "O PromptSanitizerService remove rigorosamente qualquer PII (nome de tutor, nome de pet, email, telefone, cpf) antes de enviar dados ao Groq."
    - "Todas as requisições ao Groq possuem timeout de 15s e falha graciosa sem interromper operações clínicas fundamentais."
    - "O ReengagementService identifica tutores com inatividade > 90 dias e enfileira mensagens personalizadas respeitando as cotas do plano (assertCanSendNotification)."
    - "O ClinicalCopilotService recebe sintomas e histórico pseudonimizado e retorna sugestões estruturadas em JSON com hipóteses CID-V e condutas."
    - "O NoShowPredictorService calcula probabilidade de falta baseada em faltas anteriores e histórico do cliente."
    - "A tela de prontuário e detalhes do Pet inclui o botão e modal interativo do Copilot de Anamnese."
    - "A agenda de consultas exibe badge visual do risco de no-show para agendamentos futuros."
  artifacts:
    - path: "backend/src/ai/groq.service.ts"
      provides: "Comunicação com Groq API (llama-3.1-70b-versatile), timeout e resolução de credenciais"
    - path: "backend/src/ai/prompt-sanitizer.service.ts"
      provides: "Sanitização de PII e conformidade com LGPD"
    - path: "backend/src/ai/clinical-copilot.service.ts"
      provides: "Motor de hipóteses diagnósticas CID-V e sugestões clínicas"
    - path: "backend/src/ai/reengagement.service.ts"
      provides: "Detecção de inatividade e geração contextual de mensagens de retenção"
    - path: "backend/src/ai/no-show-predictor.service.ts"
      provides: "Cálculo heurístico de probabilidade de falta"
    - path: "frontend/src/components/clinical/AnamnesisCopilotModal.tsx"
      provides: "Interface de apoio diagnóstico em tempo real no prontuário"

nice_to_haves:
  - "Configuração na página de Settings da clínica para informar chave própria da Groq com teste de conexão."
  - "Filtro na Agenda para listar consultas com risco de no-show ALTO para contato prioritário da recepção."
---

# Phase 17: Plano de Implementação — IA Assistente (AI Copilot & Otimizador de Consultas)

## Wave 1: Backend & Motor de Inteligência Artificial (Core AI Services)

### Tarefa 1.1: Módulo `AiModule`, `GroqService` & Resolução de Credenciais [completed]
- **Objetivo:** Estabelecer a infraestrutura de comunicação com o Groq API.
- **Implementação:**
  - [x] Instalar pacote oficial `groq-sdk` no backend.
  - [x] Criar `backend/src/ai/groq.service.ts`:
    - Resolução de credenciais: busca chave da clínica em `NotificationConfig` ou tabela dedicada; se ausente, recorre a `process.env.GROQ_API_KEY`.
    - Timeout de 15 segundos configurado em todas as chamadas.
    - Suporte aos modelos `llama-3.1-70b-versatile` e `mixtral-8x7b-32768`.
    - Fallback gracioso com log de erro estruturado sem quebrar chamadas upstream.
  - [x] Criar `backend/src/ai/ai.module.ts` e registrar no `app.module.ts`.
  - [x] Criar teste unitário `backend/src/ai/groq.service.spec.ts`.
- **Estimativa de Complexidade:** Média (3 pontos)

### Tarefa 1.2: LGPD & Pseudonimização Rigorosa (`PromptSanitizerService`) [completed]
- **Objetivo:** Blindar os prompts contra vazamento de PII (Privacy by Design).
- **Implementação:**
  - [x] Criar `backend/src/ai/prompt-sanitizer.service.ts`:
    - Expressões regulares e substituições seguras:
      - Substituição de nomes de tutores por `"Tutor #<clientId>"` ou id numérico.
      - Substituição de nomes de pets por `"Paciente #<petId> (Espécie: <species>, Raça: <breed>, Idade: <age> anos)"`.
      - Remoção e mascaramento de telefones, e-mails, CPFs e endereços.
    - Método `sanitizeAnamnesisPrompt(pet, clinicalHistory, symptoms)` gerando contexto limpo para o LLM.
    - Método `sanitizeReengagementPrompt(petInfo, lastVisitDate, daysInactive)`.
    - Validador pós-geração: garante que a resposta do LLM está no formato JSON esperado e não contém injeções.
  - [x] Criar teste unitário `backend/src/ai/prompt-sanitizer.service.spec.ts` com casos de borda e validação de não-vazamento de dados pessoais.
- **Estimativa de Complexidade:** Média (3 pontos)

### Tarefa 1.3: Copilot de Anamnese & Sugestões Clínicas (`ClinicalCopilotService`) [completed]
- **Objetivo:** Fornecer suporte à tomada de decisão veterinária baseado em sintomas relatados.
- **Implementação:**
  - [x] Criar `backend/src/ai/clinical-copilot.service.ts`:
    - Recebe dados do paciente (espécie, raça, idade, peso atual, alergias conhecidas, sintomas atuais e notas prévias).
    - Executa sanitização via `PromptSanitizerService`.
    - Constrói system prompt médico veterinário especializado solicitando:
      - Diagnósticos prováveis com código CID-V (ou classificação veterinária correspondente).
      - Grau de relevância/urgência.
      - Exames complementares prioritários recomendados.
      - Alertas de contraindicação medicamentosa e fatores de risco.
      - Plano terapêutico / condutas sugeridas.
    - Exige retorno em JSON estruturado via modo `response_format: { type: "json_object" }`.
  - [x] Expor endpoint `POST /ai/clinical-copilot/suggest` no `AiController` protegido por `JwtAuthGuard`.
  - [x] Criar teste unitário `backend/src/ai/clinical-copilot.service.spec.ts`.
- **Estimativa de Complexidade:** Média-Alta (5 pontos)

### Tarefa 1.4: Preditor de No-Show (`NoShowPredictorService`) [completed]
- **Objetivo:** Calcular o risco de não comparecimento do paciente na consulta agendada.
- **Implementação:**
  - [x] Criar `backend/src/ai/no-show-predictor.service.ts`:
    - Analisa histórico do tutor na clínica:
      - Total de consultas agendadas vs. `NO_SHOW` e `CANCELLED`.
      - Recorrência de confirmações no histórico de notificações.
      - Fatores de risco contextuais (agendamento feito com antecedência muito longa, horários em fins de semana, histórico de inadimplência ou cancelamentos sucessivos).
    - Retorna score numérico de 0 a 100 e classificação:
      - `LOW` (0-29%): Baixo risco de falta.
      - `MEDIUM` (30-69%): Risco moderado, recomendada mensagem de confirmação padrão.
      - `HIGH` (70-100%): Alto risco de falta, recomendada confirmação ativa via WhatsApp pela recepção.
  - [x] Expor endpoint `GET /ai/no-show-risk/:appointmentId` ou cálculo acoplado na listagem de consultas.
  - [x] Criar teste unitário `backend/src/ai/no-show-predictor.service.spec.ts`.
- **Estimativa de Complexidade:** Média (3 pontos)

### Tarefa 1.5: Reengajamento Automatizado de Clientes Inativos (`ReengagementService`) [completed]
- **Objetivo:** Recuperar clientes sem visitas há mais de 90 dias com mensagens humanizadas geradas por IA.
- **Implementação:**
  - [x] Criar `backend/src/ai/reengagement.service.ts`:
    - Identifica clientes com última consulta há mais de 90 dias cuja clínica possui notificações ativas.
    - Valida limite de cota mensal via `BillingService.assertCanSendNotification(clinicId)`.
    - Gera mensagem carinhosa e contextual usando Groq (`mixtral-8x7b-32768` ou `llama-3.1-70b-versatile`):
      - Cita espécie do pet e lembretes de check-up preventivo / vacinação.
      - Mantém o prompt sem PII; preenche as variáveis de interpolação no NestJS antes do envio.
    - Enfileira no BullMQ via `NotificationsService.enqueueNotification` com evento `'RETENTION'`.
    - Registra marco para evitar reengajamentos repetidos num intervalo inferior a 60 dias.
  - [x] Adicionar cron semanal em `SchedulerService` para processar lotes de reengajamento de forma distribuída.
  - [x] Testes unitários para o fluxo de busca, cota e disparo.
- **Estimativa de Complexidade:** Média-Alta (5 pontos)


---

## Wave 2: Frontend & Experiência do Usuário (UI Integration) [completed]

### Tarefa 2.1: Cliente HTTP & Tipos de IA (`frontend/src/lib/api.ts`) [completed]
- **Objetivo:** Adicionar tipagens e chamadas de API para os novos endpoints de IA.
- **Implementação:**
  - [x] Adicionar interfaces TypeScript:
    - `ClinicalCopilotSuggestion`, `DiagnosticHypothesis`, `RecommendedExam`.
    - `NoShowRiskEvaluation` (`score`, `level: 'LOW' | 'MEDIUM' | 'HIGH'`, `stats`).
    - `ReengagementCandidate`, `ReengagementBatchResult`.
  - [x] Adicionar métodos no cliente `aiApi`:
    - `aiApi.suggestCopilot(petId, symptoms, additionalNotes)`
    - `aiApi.getNoShowRisk(appointmentId)`
    - `aiApi.getReengagementCandidates()`
    - `aiApi.triggerReengagementBatch()`
- **Estimativa de Complexidade:** Baixa (1 ponto)

### Tarefa 2.2: Modal & Assistente de Anamnese no Prontuário (`AnamnesisCopilotModal.tsx`) [completed]
- **Objetivo:** Interface interativa e ágil no atendimento veterinário.
- **Implementação:**
  - [x] Criar `frontend/src/components/clinical/AnamnesisCopilotModal.tsx`:
    - Botão estilizado com ícone de IA (Sparkles) no cabeçalho do prontuário e no modal de evolução clínica.
    - Card de entrada com sintomas e notas adicionais.
    - Exibição das hipóteses geradas com tags coloridas por urgência (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), badges CID-V clicáveis e exames sugeridos com classificação ESSENCIAL vs COMPLEMENTAR.
    - Ações rápidas:
      - *"Copiar para o Prontuário"* (insere o texto formatado no campo de conteúdo clínico sem sobrepor anotações prévias do veterinário).
  - [x] Integrar o componente na página [`PetDetails.tsx`](file:///home/moa-dev/projetos/vetos-ai/frontend/src/pages/PetDetails.tsx).
- **Estimativa de Complexidade:** Média (3 pontos)

### Tarefa 2.3: Indicador de Risco de No-Show na Agenda de Consultas [completed]
- **Objetivo:** Alerta visual na listagem e cards de agendamento.
- **Implementação:**
  - [x] Criar `frontend/src/components/appointments/NoShowRiskBadge.tsx`:
    - Badge visual elegante com tooltip explicativo dos motivos do risco.
    - Cache em memória de 5 minutos com deduplicação de requisições concorrentes.
    - Estilização semafórica compatível com Light/Dark mode:
      - Verde (`Baixo Risco`): histórico de comparecimento alto.
      - Amarelo (`Risco Médio`): agendamento moderado.
      - Vermelho pulsante (`Alto Risco`): histórico recorrente de ausências.
  - [x] Integrar nos cards da agenda em [`AppointmentCard.tsx`](file:///home/moa-dev/projetos/vetos-ai/frontend/src/components/appointments/AppointmentCard.tsx) (usado em [`Appointments.tsx`](file:///home/moa-dev/projetos/vetos-ai/frontend/src/pages/Appointments.tsx)).
  - [x] Ação rápida no card de alto risco: botão de atalho *"Lembrete WhatsApp"* via `wa.me` com mensagem amigável contextual.
- **Estimativa de Complexidade:** Média (2 pontos)

### Tarefa 2.4: Painel / Aba de Reengajamento de Pacientes [completed]
- **Objetivo:** Visibilidade para o gestor da clínica sobre tutores inativos e campanhas de retenção por IA.
- **Implementação:**
  - [x] Criar `frontend/src/pages/messaging/ReengagementPage.tsx` e registrar em `App.tsx` e `MessagingHubPage.tsx`.
  - [x] Exibir métricas de clientes recuperados vs. inativos (total, inatividade moderada e crítica).
  - [x] Tabela de pacientes inativos com botão de *"Simular Mensagem"* e *"Disparar Lembretes em Lote"*.
  - [x] Criar `frontend/src/components/reengagement/ReengagementPreviewModal.tsx` com preview seguro e interpolação estritamente local no frontend (zero PII enviado ao LLM).
  - [x] Botão de disparo em lote chamando `aiApi.triggerReengagementBatch()` com loading state para evitar double-submit e feedback amigável via Toast.
- **Estimativa de Complexidade:** Média (3 pontos)

---

## Critérios de Qualidade e Definition of Done

1. **Compilação e Linter:** `npm run build` do backend e frontend com zero erros de tipagem.
2. **Testes Unitários:** Cobertura de 100% dos novos services de IA (`groq.service.spec.ts`, `prompt-sanitizer.service.spec.ts`, `clinical-copilot.service.spec.ts`, `no-show-predictor.service.spec.ts`).
3. **Auditoria LGPD:** Testes específicos confirmando que nenhuma string contendo nome real, telefone, e-mail ou documento trafega no payload enviado à API da Groq.
4. **Resiliência:** Testes de timeout simulado da Groq validando que a aplicação não trava e retorna status adequado.
