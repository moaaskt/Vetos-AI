# Roadmap do Projeto — VetOS AI

Este documento detalha o planejamento das próximas etapas de evolução técnica e de negócios do **VetOS AI**. As fases propostas visam estabilizar a arquitetura SaaS, enriquecer a experiência do veterinário no atendimento e habilitar inteligência artificial para otimização operacional.

---

```mermaid
gantt
    title Cronograma Estimado de Evolução do VetOS AI
    dateFormat  YYYY-MM-DD
    section Fase 14B
    Vacinas Frontend UI            :active, 2026-06-15, 7d
    section Fase 15
    SaaS Billing & Stripe Integration  : 2026-06-22, 14d
    section Fase 16
    Prontuário Avançado & Assinatura   : 2026-07-06, 14d
    section Fase 17
    AI Copilot & Otimizações Anamnese : 2026-07-20, 21d
    section Fase 18
    Segurança, Rate Limit & Testes e2e : 2026-08-10, 10d
```

---

## Detalhamento das Próximas Fases

### Phase 14B: Interface de Gerenciamento de Vacinas (Frontend UI)

- **Goal:** Fornecer ao administrador da clínica visibilidade completa sobre o motor de lembretes automáticos de imunização.
- **Funcionalidades**:
  - Tela de monitoramento de lembretes futuros na fila do BullMQ (D0, D-1, D-7).
  - Capacidade de desativar ou forçar o disparo manual imediato de lembretes vacinais de um pet pelo frontend.
  - Painel de métricas dedicadas de conversão (vacinas notificadas vs. novas doses aplicadas).
- **Depends on:** Phase 14A.
- **Status:** COMPLETED

Plans:

- [x] Interface de Gerenciamento de Vacinas, Fila de Lembretes e Métricas de Conversão

### Phase 15: Faturamento SaaS & Controle de Limites (Billing)

- **Goal:** Monetizar a plataforma VetOS AI com planos recorrentes e aplicar travas automáticas para proteção de infraestrutura.
- **Funcionalidades**:
  - Integração do backend com gateways de pagamento (e.g. Stripe, Asaas) via webhooks.
  - Tela de checkout de plano e portal de faturamento para os tenants (clínicas).
  - Implementação de middlewares/guards no NestJS para bloquear operações quando a cota de uso do plano for atingida (bloqueio de criação de novos pets/membros de equipe/envios de e-mail).
- **Depends on:** Phase 2, Phase 7.
- **Status:** COMPLETED

Plans:

- [x] Faturamento SaaS, Controle de Limites (Plan Enforcement) e Portal de Assinatura [completed]

### Phase 16A: Uploads de Exames e Anexos Clínicos

- **Goal:** Habilitar o upload e armazenamento seguro de exames e laudos diretamente no prontuário do pet.
- **Funcionalidades**:
  - Área de uploads de arquivos no prontuário (laudos de exames de sangue, imagens de raio-x, ultrassom) no frontend e backend.
  - Limite de tamanho máximo de arquivos e validação rígida de formato de arquivo (MIME-types) no backend.
  - Armazenamento físico e vínculo direto com os prontuários clínicos do paciente.
- **Depends on:** Phase 11.
- **Status:** COMPLETED

Plans:

- [x] Uploads de Exames e Anexos Clínicos (StorageModule, ClinicalAttachments, Dropzone e Lightbox) [completed]

### Phase 16B: Prontuário Avançado, Layout de Impressão e Assinatura Digital

- **Goal:** Elevar o nível de conformidade legal do prontuário veterinário e permitir a assinatura digital de termos e receitas.
- **Funcionalidades**:
  - Layout limpo e responsivo para impressão física ou geração de PDF de prontuários, receitas médicas e termos de consentimento.
  - Integração com assinaturas digitais qualificadas (ICP-Brasil) para chancelar procedimentos e diagnósticos realizados.
- **Depends on:** Phase 16A.
- **Status:** COMPLETED

### Phase 16B.1: Compartilhamento de Documentos com Tutor (INSERTED)

- **Goal:** Permitir o envio de Receitas e Termos assinados para Email e WhatsApp do tutor, integrando o fluxo de assinatura digital da Phase 16B com os canais de notificação existentes.
- **Funcionalidades**:
  - Envio de receitas médicas assinadas digitalmente para o email do tutor.
  - Compartilhamento de termos de consentimento assinados via WhatsApp (Meta WhatsApp Cloud API Oficial Graph API v20.0).
  - Rota pública standalone `/documento/:hash` para visualização e impressão dos documentos sem layout administrativo.
  - Registro de histórico de compartilhamentos no prontuário do pet (`lastSharedAt` e `NotificationLog`).
- **Depends on:** Phase 16B, Phase 4.
- **Status:** COMPLETED

Plans:

- [x] Backend: Modelagem, endpoints `/share` e detalhes por hash `/verify/:hash/details` [completed]
- [x] Frontend: Rota `/documento/:hash`, Modal de Compartilhamento e Botões de Disparo [completed]

### Phase 16B.1.1: Aceite e Assinatura Digital do Tutor (INSERTED)

- **Goal:** Aceite eletrônico e assinatura digital de Termos de Consentimento pelo tutor do pet a partir da rota pública do documento.
- **Funcionalidades**:
  - Formulário com máscara de CPF e validação algorítmica rigorosa (11 dígitos).
  - Captura de dados de auditoria (IP, User-Agent, Nome, CPF e Data/Hora).
  - Atualização automática do status do termo na timeline do prontuário ("✓ Assinado pelo Tutor").
  - Prevenção de "Invalid Date" no rodapé de auditoria e layout de impressão.
- **Depends on:** Phase 16B.1
- **Status:** COMPLETED

Plans:

- [x] Aceite e Assinatura Digital do Tutor (npx prisma db push, backend validation, frontend form & mask, timeline status) [completed]

### Phase 16B.1.2: Cadastro Completo do Tutor (INSERTED)

- **Goal:** Habilitar um formulário público ou fluxo inteligente de captação de dados cadastrais completos do Tutor (Cliente) no fluxo pós-assinatura ou via link dedicado.
- **Funcionalidades**:
  - Tela pública para atualização cadastral com endereço, telefone adicional, e-mail e dados de contato de emergência.
  - Validação rigorosa dos campos e sincronização direta no banco de dados para evitar cadastros incompletos no prontuário.
  - Integração visual com o status cadastral na ficha de detalhes do Pet.
- **Depends on:** Phase 16B.1.1
- **Status:** COMPLETED

### Phase 16B.1.2.1: Portal do Tutor (INSERTED)

- **Goal:** Portal B2C mobile-first dedicado para tutores, com autenticação desacoplada por Magic Link, "Timeline da Vida do Pet", mascaramento de dados (LGPD) e acesso a documentos assinados.
- **Funcionalidades**:
  - Autenticação por Magic Link e sessão de curta duração com Refresh Token (`TutorPortalAuthGuard`).
  - Linha do tempo unificada com vacinas, consultas, exames liberados e prescrições.
  - Links diretos para visualização e verificação de documentos públicos assinados (`/documento/:hash`).
  - Mascaramento e privacidade de dados sensíveis do tutor em tela.
- **Depends on:** Phase 16B.1.2
- **Status:** COMPLETED

Plans:

- [x] Portal do Tutor: Modelagem de Identidades, Auth Magic Link, Timeline de Saúde e Documentos [completed]

### Phase 17: IA Assistente (AI Copilot) & Otimizador de Consultas

- **Goal:** Trazer inteligência artificial generativa e preditiva para o ecossistema do VetOS AI.
- **Funcionalidades**:
  - **Copilot de Anamnese**: Sugestão de possíveis diagnósticos e exames complementares com base na inserção de sintomas e queixas do tutor no prontuário.
  - **Reengajamento por IA**: Geração e redação automatizada de mensagens de e-mail e WhatsApp contextuais e humanizadas para atrair clientes inativos e em atraso vacinal.
  - **Preditor de No-Show**: Modelo de regressão ou rede simples para analisar a probabilidade de um cliente faltar à consulta, sugerindo antecipação de lembretes ou overbooking controlado.
- **Depends on:** Phase 6, Phase 11, Phase 13.
- **Status:** COMPLETED

Plans:

- [x] Wave 1: Backend & Motor de Inteligência Artificial (Core AI Services) (`17-PLAN.md`) [completed]
- [x] Wave 2: Frontend & Experiência do Usuário (UI Integration) (`17-PLAN.md`) [completed]

### Phase 18: Refinamento de Segurança, Infraestrutura e Testes e2e

- **Goal:** Sanar débitos técnicos, blindar a segurança da API e expandir a estabilidade da plataforma.
- **Funcionalidades**:
  - **Módulo Redis do NestJS**: Encapsular a conexão do `ioredis` na injeção de dependências do NestJS ao invés de usar importação direta em runtime.
  - **Rate Limiter (Throttler)**: Implementação de guards de limite de chamadas para todas as rotas da API, protegendo o sistema contra flood de e-mails/WhatsApp nos endpoints de teste.
  - **Refatoração do PetDetails**: Separar o grande componente `PetDetails.tsx` (2.184 linhas) em subcomponentes isolados e independentes.
  - **Testes e2e**: Implementar uma cobertura de testes de integração ponta a ponta com Playwright ou Cypress no frontend e backend simulando fluxos críticos de negócio.
  - **RBAC e proteção do `POST /billing/change-plan`** (achado de auditoria): `RolesGuard`/`@Roles()` e bloqueio de `STAFF`.
  - **Validação de entrada escopada** (`class-validator`) e **webhooks fail-closed** (Meta e billing com HMAC).
  - **Hardening HTTP**: `helmet` e CORS restrito por `CORS_ORIGINS`.
- **Status:** COMPLETED

Plans:

- [x] Segurança (RBAC, validação, throttler, webhooks, helmet), RedisModule, refatoração do PetDetails e e2e (`18-PLAN.md`) [completed]

### Phase 19: IA Diferencial (Prepara, Escreve, Acompanha)

- **Goal:** Trazer a IA da Phase 17 para a frente do palco e fazê-la o diferencial do VetOS AI: preparar a consulta antes, escrever o prontuário junto com o veterinário durante e acompanhar o tutor depois — sempre com o veterinário decidindo e tudo auditado.
- **Funcionalidades**:
  - **Passo zero:** trocar o modelo padrão descontinuado do Groq (`llama-3.1-70b-versatile`) por modelo atual (`gpt-oss-120b`/`gpt-oss-20b`), modelo como configuração, tetos da demo pública e contador/auditoria de uso de IA por clínica.
  - **Prontuário que se escreve sozinho:** texto livre (voz como incremento) vira prontuário estruturado editável com o copiloto embutido; nada salva sem revisão e dado ausente nunca é inventado.
  - **Resumo do paciente em 10 segundos:** topo do prontuário e card da agenda, com foto, alergias, próxima vacina e último atendimento, com cache e link para a fonte.
  - **Radar de retorno automático:** reengajamento e lembretes como rotina semanal supervisionada, aprovação do lote em um clique e métrica de pacientes que voltaram.
- **Depends on:** Phase 15, Phase 17, Phase 18.
- **Status:** APPROVED — pronta para execução quando o Moacir mandar (após a frente da área do tutor). Estratégia aprovada por ele em 15/12/2026.

Plans:

- [ ] Wave 0: Passo zero — modelo Groq atual, tetos da demo e contador de uso (`19-PLAN.md`)
- [ ] Wave 1: Prontuário que se escreve sozinho (`19-PLAN.md`)
- [ ] Wave 2: Resumo do paciente em 10 segundos (`19-PLAN.md`)
- [ ] Wave 3: Radar de retorno automático (`19-PLAN.md`)
