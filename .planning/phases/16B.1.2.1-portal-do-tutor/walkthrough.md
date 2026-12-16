# Walkthrough — Phase 16B.1.2.1: Portal do Tutor

## Visão Geral

A **Phase 16B.1.2.1 (Portal do Tutor)** entregou uma experiência B2C mobile-first dedicada para os tutores de pacientes do VetOS AI, permitindo o acompanhamento do histórico de saúde de seus animais ("Timeline da Vida do Pet"), acesso a documentos assinados (receitas e termos) e mascaramento de dados em conformidade com as diretrizes da LGPD.

---

## 1. Banco de Dados e Modelagem de Dados

*   **Identidade Digital Desacoplada (`TutorIdentity`):** Criado modelo dedicado com `publicId`, `primaryEmail`, `primaryWhatsapp`, `cpf` e preferências de notificação (`PreferredChannel`).
*   **Tokens e Sessões (`TutorPortalToken` e `TutorSession`):**
    *   `TutorPortalToken` para validação de Magic Links descartáveis (SHA-256).
    *   `TutorSession` para controle de Refresh Tokens renováveis e rastreamento de acessos.
*   **Associações & Privacidade:**
    *   Campo relacional `Client.tutorIdentityId` vinculando cadastros das clínicas à identidade unificada do tutor.
    *   Campo `ClinicalAttachment.visibleToTutor` com padrão `false`, permitindo à clínica liberar laudos e exames para o tutor de forma explícita.
*   **Seed Atualizado:** Script `backend/prisma/seed.ts` configurado para gerar `TutorIdentity` para os clientes de demonstração (João Silva, Juliana Mendes e Carlos Santos) e vincular anexos com visibilidade liberada.

---

## 2. Backend (NestJS — Módulo `tutor-platform`)

*   **Isolamento de Segurança:**
    *   `TutorPortalAuthGuard`: Guard de autorização exclusivo para rotas `/tutor/*`, que valida tokens JWT emitidos exclusivamente para tutores e injeta os escopos permitidos (`allowedPetIds`, `allowedClinicIds`, `allowedClientIds`).
    *   `@CurrentTutor()`: Decorator customizado para injeção rápida de contexto do tutor nos controllers.
*   **Serviços e Endpoints:**
    *   `TutorAuthController`: Solicitação de Magic Link (`/tutor/auth/request-link`), validação (`/tutor/auth/verify`) e renovação de tokens (`/tutor/auth/refresh`).
    *   `TutorProfileController`: Obtenção do perfil do tutor com CPF mascarado no formato `***.456.789-**`.
    *   `TutorPetsController`: Listagem de pets (`GET /tutor/pets`) e detalhes (`GET /tutor/pets/:id`).
    *   `TimelineService` & Providers: Endpoint `GET /tutor/pets/:id/timeline` agregando e ordenando cronologicamente consultas, vacinas, registros de peso, prescrições assinadas, termos de consentimento e exames disponíveis.

---

## 3. Frontend (React — Interface Mobile-First)

*   **Rotas Dedicadas:**
    *   `/tutor/login`: Tela de autenticação com solicitação de Magic Link por e-mail.
    *   `/tutor/auth/verify`: Validação transparente do token com criação de sessão e redirecionamento.
    *   `/tutor`: Painel inicial listando os pets do tutor com visual mobile-first clean.
    *   `/tutor/pets/:id`: Detalhes de saúde do pet e o componente de **Timeline da Vida do Pet**, com filtros por categoria (Vacinas, Consultas, Receitas, Exames) e agrupamento cronológico por mês/ano.
*   **Links para Documentos:** Integração direta com a rota de documentos públicos (`/documento/:hash`) para download ou visualização de receitas e termos assinados.

---

## 4. Testes e Validação

1. **Testes Unitários:**
   * Executados e aprovados via `npx jest src/tutor-platform/`:
     * `TutorPetsService`: Bloqueio de acesso a pets não vinculados ao tutor (`NotFoundException`) e filtragem rigorosa por escopo.
     * `TutorProfileService`: Mascaramento correto de CPF (`***.456.789-**`) e tratamento de tutor não encontrado.
     * `TimelineService`: Agregação de 6 fontes de dados, ordenação decrescente e links de ação em documentos.
2. **Builds de Produção:**
   * Backend: `nest build` compilado com saída `exit code 0`.
   * Frontend: `npm run build` compilado com saída `exit code 0`.
3. **Database Seed:**
   * `npx ts-node prisma/seed.ts` executado com sucesso e instâncias vinculadas.
