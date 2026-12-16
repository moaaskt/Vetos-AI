---
wave: 3
depends_on: ["03-PLAN.md"]
files_modified:
  - backend/package.json
  - backend/prisma/schema.prisma
  - backend/src/notifications/providers/meta-cloud-api.provider.ts
  - backend/src/notifications/notifications.processor.ts
  - backend/src/notifications/notifications.controller.ts
  - backend/src/notifications/webhooks/meta-webhook.controller.ts
  - frontend/src/api/notifications.ts
  - frontend/src/pages/NotificationsConfig.tsx
  - frontend/src/pages/NotificationsLogs.tsx
  - frontend/src/routes/index.tsx
autonomous: true
---

# Phase 4 Plan 4: Wave 3 - Meta WhatsApp Cloud API Oficial & Frontend Dashboard

## Goal
Substituir a integração não-oficial da Evolution API pela Meta WhatsApp Cloud API Oficial (Graph API v20.0), garantindo conformidade com as políticas da Meta contra banimento de números em produção. Implementar suporte a templates aprovados (HSM/UTILITY) para mensagens ativas, fallback de credenciais (clínica vs plataforma central), webhook oficial para recebimento de status em tempo real (`sent`, `delivered`, `read`, `failed`) e dashboard React para gestão de configurações, mapeamento de templates e observabilidade de logs.

## Tasks

<task>
<id>1</id>
<title>Meta WhatsApp Cloud API Integration</title>
<type>execute</type>
<read_first>
- backend/prisma/schema.prisma
- backend/src/notifications/notifications.processor.ts
</read_first>
<action>
1. Atualizar o Prisma Schema:
   - No modelo `NotificationConfig`, substituir os campos `whatsappInstanceUrl`, `whatsappInstanceName` e `whatsappApiKeyEncrypted` por:
     - `whatsappProvider`: Enum `WhatsappProvider` com valores `META_CLOUD_API` e `MOCK` (default: `META_CLOUD_API`).
     - `metaPhoneNumberId`: String opcional.
     - `metaWabaId`: String opcional (WhatsApp Business Account ID).
     - `metaAccessTokenEncrypted`: String opcional (armazenado com o mesmo AES-256-GCM do SMTP).
   - No modelo `NotificationTemplate`:
     - Adicionar `metaTemplateName`: String opcional (nome do template aprovado na Meta).
     - Adicionar `metaTemplateLang`: String opcional (default: "pt_BR").
     - O campo `body` de texto livre permanece para compilação do canal E-MAIL, enquanto para WHATSAPP o envio utilizará os parâmetros estruturados vinculados ao `metaTemplateName`.
   - No modelo `NotificationLog`:
     - Adicionar `metaMessageId`: String opcional com índice (`@@index([metaMessageId])`), armazenando o identificador único retornado pela Meta (`messages[0].id` / `providerMessageId`) para busca e correlação eficiente com os callbacks do Webhook.
2. Criar `MetaCloudApiProvider` em `backend/src/notifications/providers/meta-cloud-api.provider.ts`:
   - Realizar chamadas HTTP POST para `https://graph.facebook.com/v20.0/{phone_number_id}/messages`.
   - Suportar payload com `type: "template"` (HSM/UTILITY) para todas as mensagens ativas do sistema iniciadas fora da janela de 24 horas.
   - Normalizar destinatários para o padrão E.164 **sem o prefixo "+"** (ex: `5511999998888`), removendo caracteres não numéricos.
   - Implementar fallback multi-tenant de credenciais:
     - Se a clínica possuir `metaPhoneNumberId` e `metaAccessTokenEncrypted` configurados, descriptografar e utilizar as credenciais da clínica.
     - Caso contrário, realizar fallback para as variáveis de ambiente centrais do VetOS AI (`META_WHATSAPP_PHONE_NUMBER_ID`, `META_WHATSAPP_ACCESS_TOKEN`, `META_WHATSAPP_WABA_ID`).
   - **Nota de Segurança:** O token de acesso da Meta deve ser gerado a partir de um **System User** (com permissão `whatsapp_business_messaging` e validade permanente), nunca de um usuário humano temporário.
3. Atualizar `NotificationsProcessor`:
   - Chamar o `MetaCloudApiProvider` quando o canal for `WHATSAPP` e o provedor configurado for `META_CLOUD_API`.
   - Persistir o ID da mensagem retornado pela Meta (`messages[0].id`) no campo `metaMessageId` (e `providerMessageId`) do `NotificationLog` para correlação futura com webhooks.
</action>
<acceptance_criteria>
- Chamadas HTTP para envio de WhatsApp atingem a Meta Graph API v20.0 com `type: "template"`.
- Números de telefone são normalizados para formato E.164 sem o sinal "+".
- Clínicas sem credenciais próprias herdam as credenciais centrais do VetOS do `.env`.
- Falhas e `metaMessageId` retornado pela Meta são devidamente capturados e gravados em `NotificationLog`.
</acceptance_criteria>
</task>

<task>
<id>1-B</id>
<title>Webhook Meta WhatsApp (Verificação e Status de Entrega)</title>
<type>execute</type>
<read_first>
- backend/src/notifications/notifications.processor.ts
</read_first>
<action>
1. Criar o controller público `MetaWebhookController` mapeado na rota `/webhooks/meta-whatsapp`:
   - **Exclusão de Autenticação JWT:** Decorar o controller/métodos com `@Public()` (ou manter o controller expressamente sem `@UseGuards(JwtAuthGuard)` se o guard for por controller, ou criar/utilizar o SetMetadata `IS_PUBLIC_KEY` para contornar qualquer guard global), garantindo que tanto o GET quanto o POST sejam acessíveis publicamente pela Meta sem cabeçalho Authorization.
   - **Endpoint GET `/webhooks/meta-whatsapp`:**
     - Responder ao desafio de validação da Meta verificando `hub.mode === 'subscribe'` e `hub.verify_token === process.env.META_WEBHOOK_VERIFY_TOKEN`.
     - Retornar o `hub.challenge` como resposta de texto simples caso o token seja válido, ou status 403 Forbidden se inválido.
   - **Endpoint POST `/webhooks/meta-whatsapp`:**
     - Receber notificações assíncronas de status de mensagens da Meta (`statuses`: `sent`, `delivered`, `read`, `failed`).
     - Localizar o registro correspondente no `NotificationLog` através do `providerMessageId`.
     - Atualizar o status do `NotificationLog`:
       - `delivered`: registrar timestamp de entrega se aplicável.
       - `read`: registrar leitura se aplicável.
       - `failed`: marcar status como `FAILED` e persistir a mensagem/código de erro retornado pela Meta (ex: número inválido, template rejeitado).
     - Responder imediatamente com HTTP 200 OK para evitar reenvios da Meta.
</action>
<acceptance_criteria>
- Ambos os endpoints GET e POST respondem sem exigência de token JWT (excluídos da autenticação global).
- O endpoint GET responde com o desafio da Meta quando o `hub.verify_token` confere.
- O endpoint POST processa eventos de status (`sent`, `delivered`, `read`, `failed`) e atualiza o `NotificationLog` correspondente pelo `providerMessageId`.
</acceptance_criteria>
</task>

<task>
<id>2</id>
<title>Backend REST API para Configurações e Templates da Meta</title>
<type>execute</type>
<read_first>
- backend/src/notifications/notifications.module.ts
</read_first>
<action>
1. Atualizar e expor no `NotificationsController`:
   - Endpoint `GET /notifications/config`: Retorna a configuração da clínica (ocultando tokens sensíveis).
   - Endpoint `PUT /notifications/config`: Salva/atualiza os campos SMTP e Meta Cloud API (`metaPhoneNumberId`, `metaWabaId`, `metaAccessTokenEncrypted` criptografado via AES-256-GCM).
   - Endpoint `POST /notifications/config/test-connection`: Testa o envio de mensagem direta usando as credenciais informadas para validar o token da Meta.
   - Endpoints para `NotificationTemplate`:
     - `GET /notifications/templates`: Listar templates por evento da clínica.
     - `PUT /notifications/templates/:id`: Salvar o mapeamento do evento para `metaTemplateName`, `metaTemplateLang` e texto base para e-mail.
   - Endpoints de observabilidade e logs:
     - `GET /notifications/logs`: Listagem paginada com filtros por canal, status e data.
     - `POST /notifications/logs/:id/retry`: Reenfileirar disparo manual para mensagens com falha.
</action>
<acceptance_criteria>
- Endpoints salvam e leem os dados da Meta Cloud API com criptografia do access token.
- Mapeamento de eventos para nomes de templates Meta é persistido no banco de dados.
- Endpoint de teste de conexão valida a comunicação com a API oficial da Meta.
</acceptance_criteria>
</task>

<task>
<id>3</id>
<title>Frontend Dashboard: Configurações Meta Cloud API e Mapeamento de Templates</title>
<type>execute</type>
<read_first>
- frontend/src/routes/index.tsx
</read_first>
<action>
1. Atualizar `frontend/src/api/notifications.ts` para refletir a nova estrutura da Meta Cloud API.
2. Em `NotificationsConfig.tsx`:
   - Adicionar formulário de configuração da Meta WhatsApp Cloud API:
     - Campo `metaPhoneNumberId` (ID do Número de Telefone no WhatsApp Business).
     - Campo `metaWabaId` (WhatsApp Business Account ID).
     - Campo `metaAccessTokenEncrypted` (Token de Acesso permanente de System User).
     - Indicador informativo: se não preenchido, a clínica utiliza o número oficial transacional padrão do VetOS AI.
   - Adicionar seção de **Mapeamento de Templates Meta (HSM)**:
     - Para cada evento transacional (`APPOINTMENT_CREATED`, `APPOINTMENT_REMINDER_24H`, `VACCINE_REMINDER`, `DOCUMENT_SHARED`, etc.):
       - Campo para informar o `metaTemplateName` (nome exato aprovado no painel da Meta).
       - Campo `metaTemplateLang` (com "pt_BR" pré-selecionado por padrão).
       - Editor do corpo de texto livre dedicado exclusivamente ao canal E-MAIL.
   - Botão **"Testar Conexão WhatsApp"** que chama o endpoint de teste e exibe feedback em modal/toast.
</action>
<acceptance_criteria>
- Interface permite preenchimento dos identificadores oficiais da Meta e token de System User.
- Seção de templates permite mapear o nome e idioma do template oficial para cada evento.
- Botão "Testar Conexão" executa a validação e exibe retorno claro na tela.
</acceptance_criteria>
</task>

<task>
<id>4</id>
<title>Frontend Dashboard: Observabilidade e Logs</title>
<type>execute</type>
<read_first>
- frontend/src/pages/super-admin/NotificationsConfig.tsx
</read_first>
<action>
1. Construir ou aprimorar a tela de `NotificationsLogs.tsx`.
2. Exibir tabela paginada com histórico de notificações enviadas e com falhas.
3. Implementar filtros por status (`PENDING`, `SENT`, `DELIVERED`, `READ`, `FAILED`), canal (`EMAIL`, `WHATSAPP`) e busca por destinatário.
4. Adicionar botão de ação em logs com falha para reenvio manual ("Reenviar Notificação").
</action>
<acceptance_criteria>
- Logs de notificações exibem status atualizados pela Meta (incluindo entregue e lido).
- Mensagens que falharam possuem ação funcional de reprocessamento manual pela UI.
</acceptance_criteria>
</task>

## Verification
<verification>
<criteria>
- O backend comunica com a Meta WhatsApp Cloud API Oficial (`https://graph.facebook.com/v20.0`) utilizando payloads do tipo `template`.
- Números são enviados sem o sinal "+" e no padrão internacional E.164.
- O webhook `/webhooks/meta-whatsapp` valida o `hub.verify_token` no GET e atualiza o `NotificationLog` no POST.
- O painel frontend permite cadastrar credenciais oficiais da Meta, mapear nomes de templates aprovados e monitorar logs em tempo real.
- Falhas na API da Meta são tratadas e gravadas no log com detalhes do erro retornado.
</criteria>
</verification>

<must_haves>
- [x] Integração com Meta WhatsApp Cloud API Oficial (Graph API v20.0)
- [x] Endpoint de Webhook para verificação de token e status de entrega da Meta
- [x] Suporte a templates oficiais (HSM/UTILITY) com normalização E.164 sem "+"
- [x] Fallback de credenciais (clínica vs plataforma central)
- [x] Armazenamento criptografado do token permanente de System User
- [x] Backend REST API para configurações, mapeamento de templates e logs
- [x] React UI para configurações da Meta e mapeamento de templates
- [x] React UI para Logs & Observabilidade com reenvio manual
</must_haves>
