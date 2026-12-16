# Phase 19: IA Diferencial (Prepara, Escreve, Acompanha) - Context

**Data:** 15 de Dezembro de 2026
**Status:** Aprovada pelo Moacir — pronta para execução quando ele mandar (depois da frente da área do tutor)
**Provedor de IA:** Groq (chave por clínica cifrada + fallback central, como na Phase 17)
**Documento de origem:** estratégia de IA aprovada pelo Moacir em 15/12/2026

---

<domain>
## 1. Fronteiras e Escopo da Fase

A **Phase 19** traz a IA que já existe (Phase 17) para a frente do palco e a transforma no diferencial do **VetOS AI**. A tese aprovada:

> **O VetOS IA é a clínica que lembra, percebe e prepara** — prepara a consulta antes, escreve o prontuário junto com o veterinário durante, e acompanha o tutor depois. Síntese: **prepara, escreve, acompanha.**

Escopo (Top 3 da fase 1 da estratégia, nesta ordem):

0. **Passo zero — modelo Groq atual:** o modelo padrão `llama-3.1-70b-versatile` foi descontinuado para contas Free/Developer; trocar por modelo atual (`openai/gpt-oss-120b` para tarefas clínicas, `openai/gpt-oss-20b` ou equivalente pequeno para classificação/resumo) e confirmar que o copiloto responde de verdade. Modelo passa a ser configuração, não código.
1. **Prontuário que se escreve sozinho:** texto livre (digitado; voz como incremento) vira prontuário estruturado editável — queixa, anamnese, exame físico, conduta, prescrição sugerida — com o copiloto da Phase 17 embutido como segunda camada. Nada salva sem revisão do veterinário.
2. **Resumo do paciente em 10 segundos:** resumo curto no topo do prontuário e no card da agenda (foto, alergias, próxima vacina, último atendimento, tendência de peso), com cache e link para a fonte de cada afirmação.
3. **Radar de retorno automático:** reengajamento + lembretes viram rotina semanal supervisionada — sistema monta a lista, gera mensagens personalizadas, clínica aprova o lote com um clique, relatório mostra quantos voltaram.

Fora de escopo nesta fase (roadmap futuro da estratégia): pós-consulta automático pro tutor, leitura de exame anexado, agenda que se defende (no-show agindo), copiloto de gestão, assistente do tutor, triagem de mensagens, previsão de receita, saúde das clínicas no super admin.

</domain>

---

<audit_findings>
## 2. Achados da Auditoria Prévia

### A. IA existente (Phase 17, concluída)
- **Copiloto de anamnese** funcional (`POST /ai/clinical-copilot/suggest`), com fallback sem chave — mas é um botão discreto no prontuário; visitante da demo não percebe.
- **Preditor de no-show** heurístico com badge na agenda.
- **Reengajamento** de inativos >90 dias com mensagem gerada, preview e disparo em lote via BullMQ — enterrado em Configurações → Mensageria.
- **Infra reaproveitável:** `backend/src/ai/` com Groq (timeout, fallback gracioso), chave por clínica cifrada + fallback central, sanitizador/pseudonimizador LGPD.

### B. Alerta técnico
- Modelo padrão `llama-3.1-70b-versatile` descontinuado na Groq para Free/Developer (ago/2026, recomendação `gpt-oss-20b/120b`). Em produção o copiloto pode estar caindo no fallback silencioso. Verificar e trocar é o passo zero.

### C. Restrições reais
- Projeto de portfólio: demo pública precisa demonstrar o diferencial em ~30 segundos, com dados fictícios.
- Hospedagem Oracle free tier micro (952Mi de RAM): nada de modelo local; IA é API externa chamada pelo backend NestJS.
- Custo-alvo ~1 centavo de real por chamada típica; tier grátis dentro dos limites.
- Multi-tenant com isolamento por `clinicId`; billing com planos já existe (cotas de IA amarram nele).
- Sistema inteiro funciona sem IA (fallback manual) — princípio inegociável.

</audit_findings>

---

<decisions>
## 3. Decisões

### Aprovadas pelo Moacir em 15/12/2026
- **D-01:** Rumo da estratégia aprovado ("prepara, escreve, acompanha") e Top 3 da fase 1 na ordem: prontuário que se escreve, resumo do paciente, radar de retorno.
- **D-02:** IA é o diferencial do sistema e deve ficar visível na demo, não escondida em telas secundárias.
- **D-03:** Execução começa quando o Moacir mandar, depois da frente da área do tutor; nada de deploy sem OK explícito dele.

### Recomendações adotadas (Moacir/Xico revisarem se discordarem)
- **D-04:** Voz no prontuário entra como incremento rápido depois do texto livre (transcrição via Groq/Whisper reaproveitando o mesmo fluxo), não bloqueia a entrega inicial.
- **D-05:** Chave de IA ligada na demo pública, com teto de gasto duro e rate limit por IP/sessão — é portfólio, tem que brilhar sem torrar cota.
- **D-06:** Contador de uso de IA por clínica desde o passo zero; cota por plano só é cobrada quando houver clínica pagante de verdade.
- **D-07:** Assistente do tutor entra no roadmap como visão (fase futura), começando só com orientação já registrada pela clínica — proibido diagnosticar/prescrever.
- **D-08:** Batizar a IA com nome comercial na fase 1 (ex.: "Copiloto VetOS") e usar na landing.

### Regras permanentes (herdadas da Phase 17 e da estratégia)
- Nenhuma PII do tutor sai para API externa; pet pseudonimizado; personalização montada localmente.
- IA sugere, veterinário decide e assina — diagnóstico/prescrição autônomos são proibidos.
- Nenhuma mensagem ao tutor sem aprovação humana nesta fase.
- Toda sugestão rotulada como gerada por IA, com auditoria (clínica, usuário, tarefa, modelo, tokens, custo estimado, latência, aceita/editada/descartada).
- Sem chave, sem rede ou com cota estourada: cada tela volta ao fluxo manual, sem erro feio.
- Segredo só em env/cofre; nunca no frontend nem no repositório (público).

</decisions>
