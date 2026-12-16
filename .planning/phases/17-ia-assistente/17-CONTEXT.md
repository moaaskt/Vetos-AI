# Phase 17: IA Assistente (AI Copilot & Otimizador de Consultas) - Context

**Data:** 15 de Outubro de 2026  
**Status:** Pronto para Planejamento  
**Provedor de IA Homologado:** Groq (modelos `llama-3.1-70b-versatile` e `mixtral-8x7b-32768`)  

---

<domain>
## 1. Fronteiras e Escopo da Fase

A **Phase 17** estabelece a infraestrutura de inteligência artificial generativa e preditiva no **VetOS AI**, focando em três pilares prioritários de alto valor clínico e operacional para as clínicas veterinárias:

1. **Reengajamento por IA (Customer Retention & Re-engagement):**
   - Detecção automatizada de clientes/tutores inativos (sem consultas há mais de 90 dias).
   - Geração de mensagens contextuais, empáticas e personalizadas pelo LLM, levando em conta espécies, porte, idade e histórico clínico dos pets associados.
   - Enfileiramento desacoplado via BullMQ (`notificationsQueue`) integrando com o motor existente de WhatsApp (Meta Cloud API Graph v20.0) e E-mail (SMTP).
   - Validação de cotas de envio via `BillingService.assertCanSendNotification(clinicId)`.

2. **Copilot de Anamnese & Apoio Diagnóstico (Clinical Copilot):**
   - Assistente integrado à tela de prontuário / consulta médica (`ClinicalRecords` e `PetDetails`).
   - Botão interativo *"Sugerir Diagnóstico & Conduta"* que envia queixa principal, sintomas, histórico recente e alergias conhecidas.
   - Retorno estruturado com:
     - Hipóteses diagnósticas com correlação CID-V (Classificação Internacional de Doenças Veterinárias).
     - Sugestões de exames complementares recomendados.
     - Alertas preventivos (ex: riscos por raça/espécie ou interações medicamentosas).
     - Condutas clínicas sugeridas em formato de tópicos acionáveis.
   - Interface rápida com inserção em um clique no prontuário médico.

3. **Preditor de No-Show (Missed Appointment Probability):**
   - Heurística e motor estatístico/IA que avalia a probabilidade de falta do tutor em consultas agendadas.
   - Ponderação com base no histórico de ausências/cancelamentos prévios do cliente, antecedência do agendamento, dia da semana e horário.
   - Badge visual de risco (`Baixo`, `Médio`, `Alto`) integrado à Agenda de Consultas (`Appointments`), permitindo que a recepção realize confirmações ativas direcionadas.

</domain>

---

<audit_findings>
## 2. Achados da Auditoria Prévia do Repositório

### A. Módulo de Notificações (`backend/src/notifications/`)
- **Padrão de Providers:** O `MetaCloudApiProvider` e `SmtpProvider` utilizam injeção de dependência e resolução hierárquica de credenciais (credencial criptografada própria da clínica com fallback para credenciais de ambiente centrais do sistema).
- **Enfileiramento via BullMQ:** O `NotificationsService` expõe `enqueueNotification(input: EnqueueNotificationInput)` que cria um log em `NotificationLog` e insere o job na fila `'notifications'`.
- **Processador Resiliente:** `NotificationsProcessor` trata falhas, normaliza telefones no padrão E.164 e atualiza o status para `SENT` ou `FAILED`.
- **Aproveitamento na Phase 17:** O motor de reengajamento por IA irá delegar o despacho para o `NotificationsService`, utilizando o evento `RETENTION` já previsto no enum do serviço.

### B. Módulo de Faturamento e Limites (`backend/src/billing/billing.service.ts`)
- O `BillingService` dispõe dos métodos de enforcement:
  - `assertCanSendNotification(clinicId)`: Impede estouro da cota mensal de mensagens (`maxNotifications`).
- **Aproveitamento na Phase 17:** O gerador de reengajamento por IA deve invocar `assertCanSendNotification` antes de disparar campanhas automatizadas, prevenindo estouro de plano do tenant.

### C. Esquema do Banco de Dados (`backend/prisma/schema.prisma`)
- **`Client`**: Possui `name`, `phone`, `whatsapp`, `email`, histórico de `appointments` e `pets`.
- **`Pet`**: Possui `species`, `breed`, `age`, `allergies`, `clinicalRecords`, `vaccineRecords` e `clinicalAttachments`.
- **`Appointment`**: Possui `status` (`SCHEDULED`, `CONFIRMED`, `CANCELLED`, `COMPLETED`, `NO_SHOW`), `date` e relacionamentos com `pet` e `client`.
- **`ClinicalRecord`**: Possui `type`, `title`, `content` e `date`.
- **`NotificationConfig`**: Modelo 1:1 com `Clinic`, ideal para armazenar opcionalmente o `groqApiKeyEncrypted` próprio da clínica.
- **Aproveitamento na Phase 17:**
  - O cálculo de No-Show consome histórico de `Appointment` filtrando por `clientId` e `status: NO_SHOW` vs `COMPLETED`.
  - O reengajamento avalia `MAX(Appointment.date)` para identificar inatividade superior a 90 dias.
  - O copilot de anamnese consome dados clínicos do `Pet` e `ClinicalRecord`.

### D. Estado do Projeto (`.planning/STATE.md` e `.planning/ROADMAP.md`)
- Phase 18 concluída (Segurança, RBAC, Rate Limit, Webhooks HMAC e Testes e2e).
- Phase 15 concluída (Billing e Quotas).
- Phase 17 é o próximo passo natural e prioritário do Roadmap v1.0.

</audit_findings>

---

<decisions>
## 3. Decisões Técnicas e Arquiteturais Obrigatórias

### D-01: Provedor de LLM — Groq API
- **Modelos Homologados:**
  - `llama-3.1-70b-versatile` (recomendado para anamnese e diagnósticos devido à alta capacidade clínica e raciocínio).
  - `mixtral-8x7b-32768` (alternativa para geração rápida de textos de retenção).
- **Latência Ultrabaixa:** Groq LPU oferece inferência em milissegundos, fundamental para a experiência do veterinário em tempo de consulta.
- **Configuração:** `GROQ_API_KEY` declarada em `.env` e carregada via `ConfigService`.

### D-02: Módulo Isolado `AiModule` & `GroqService`
- Módulo independente `backend/src/ai/`:
  - `AiModule`: encapsula os serviços de inteligência artificial.
  - `GroqService`: cliente HTTP/SDK com timeout de 15 segundos, retry exponencial e fallback graceful.
  - Injetável em `ClinicalRecordsService`, `SchedulerService` e controllers.

### D-03: Multi-tenant & Credenciais Próprias da Clínica
- Padrão análogo ao `MetaCloudApiProvider`:
  1. Verifica se a clínica tem `groqApiKey` configurada e criptografada via `EncryptionService`.
  2. Fallback imediato e transparente para a `GROQ_API_KEY` central da plataforma VetOS AI.

### D-04: LGPD e Pseudonimização Obrigatória (`PromptSanitizerService`)
- **Regra Absoluta:** Nenhuma Informação Pessoal Identificável (PII) pode ser transmitida à API do Groq em hipótese alguma.
- **`PromptSanitizerService`:**
  - Remove e substitui nomes de pessoas físicas por tokens de paciente/tutor:
    - Tutor → `"Tutor #<hash_ou_id_curto>"`
    - Pet → `"Paciente Pet #<hash_ou_id_curto> (Espécie: <especie>, Raça: <raca>, Idade: <idade> anos)"`
  - Remove números de telefone, CPFs, e-mails, endereços completos e dados bancários antes do envio do prompt.
- **Composição de Template no Retorno:** A personalização final para o cliente (ex: *"Olá, Carlos! Como está o Rex?"*) é injetada localmente no NestJS pós-retorno da IA, usando o template engine local (`{{clientName}}`, `{{petName}}`).

### D-05: Falha Silenciosa e Resiliência Operacional (Graceful Degradation)
- Todas as chamadas à IA devem estar envolvidas em blocos `try-catch` robustos.
- Em caso de timeout (>15s), indisponibilidade do Groq ou chave inválida:
  - O sistema registra um log de `warn`/`error`.
  - **Nunca interrompe** a gravação do prontuário, a visualização da agenda ou a criação de consultas.
  - Retorna uma resposta estruturada de fallback informativo para a interface.

### D-06: Validação Estrita das Respostas do LLM
- Prompts do Copilot exigem saída em formato JSON estruturado (`json_object` mode do Groq).
- Validação estrutural do schema da resposta antes de qualquer persistência ou renderização na UI para evitar alucinações ou injeção de scripts.

</decisions>
