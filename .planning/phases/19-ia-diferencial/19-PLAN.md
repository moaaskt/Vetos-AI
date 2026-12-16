---
phase: 19-ia-diferencial
plan: "19"
type: execute
waves:
  - wave: 0
    description: "Passo zero: modelo Groq atual, modelo como configuração, tetos da demo e contador de uso de IA por clínica"
  - wave: 1
    description: "Prontuário que se escreve sozinho: texto livre vira estrutura editável com copiloto embutido e auditoria rascunho vs. final"
  - wave: 2
    description: "Resumo do paciente em 10 segundos: topo do prontuário e card da agenda, com cache e link para a fonte"
  - wave: 3
    description: "Radar de retorno automático: rotina semanal supervisionada, aprovação de lote em um clique e métrica de retorno"
depends_on: [15, 17, 18]
files_modified:
  - backend/src/ai/groq.service.ts
  - backend/src/ai/ai.controller.ts
  - backend/src/ai/prompt-sanitizer.service.ts
  - backend/prisma/schema.prisma
  - frontend/src/lib/api.ts
  - frontend/src/pages/PetDetails.tsx
  - frontend/src/pages/messaging/ReengagementPage.tsx
autonomous: false
requirements:
  - REQ-AI2-MODEL-CONFIG
  - REQ-AI2-USAGE-METERING
  - REQ-AI2-RECORD-WRITER
  - REQ-AI2-PATIENT-SUMMARY
  - REQ-AI2-RETURN-RADAR
  - REQ-AI2-AUDIT
  - REQ-AI2-DEMO-PRESENCE

must_haves:
  truths:
    - "O modelo padrão do Groq é um modelo atual suportado (gpt-oss-120b clínico / gpt-oss-20b leve) e o nome do modelo é configuração, trocável sem deploy de código."
    - "Toda chamada de IA registra clínica, usuário, tarefa, modelo, tokens, custo estimado, latência e destino da sugestão (aceita/editada/descartada)."
    - "Texto livre da consulta vira prontuário estruturado editável sem inventar dado ausente; campo sem informação fica vazio e nada salva sem clique do veterinário."
    - "O resumo do paciente só afirma o que existe no banco, regenera quando prontuário/vacina/peso mudam e não gera custo repetido (cache)."
    - "Nenhuma mensagem do radar de retorno é enviada sem aprovação humana do lote; opt-out e teto de frequência são respeitados."
    - "Sem chave, sem rede ou com cota estourada, todas as telas voltam ao fluxo manual sem erro feio."
    - "Nenhuma PII do tutor trafega para a API externa; pet vai pseudonimizado (sanitizador da Phase 17 estendido aos novos fluxos)."
  artifacts:
    - path: "backend/src/ai/groq.service.ts"
      provides: "Modelo atual via configuração, timeout e fallback gracioso"
    - path: "frontend/src/pages/PetDetails.tsx"
      provides: "Botão 'Escrever com IA', campos estruturados editáveis e resumo do paciente no topo"

nice_to_haves:
  - "Ditado por voz no prontuário (transcrição Groq/Whisper) reaproveitando o fluxo de texto livre."
  - "Landing atualizada vendendo 'prepara, escreve, acompanha' com os três momentos da IA."
  - "Nome comercial da IA (ex.: Copiloto VetOS) aplicado na UI e na landing."
---

# Phase 19: Plano de Implementação — IA Diferencial (Prepara, Escreve, Acompanha)

## Wave 0: Passo zero — destravar a IA atual

### Tarefa 0.1: Trocar modelo padrão do Groq e modelo como configuração
- **Objetivo:** Copiloto respondendo de verdade, sem fallback silencioso por modelo descontinuado.
- **Implementação:**
  - [ ] Confirmar em produção se o copiloto está caindo no fallback (log/erro do provedor).
  - [ ] Trocar padrão `llama-3.1-70b-versatile` por `openai/gpt-oss-120b` (clínico) e modelo leve `openai/gpt-oss-20b` (classificação/resumo), conferindo disponibilidade/custo no provedor antes.
  - [ ] Nome do modelo em variável de ambiente/config por tarefa — troca futura sem deploy de código.
  - [ ] Fallback de provedor atrás da mesma interface (ex.: Gemini Flash-Lite) apenas se couber sem complicar; senão registrar como tarefa futura.
- **Aceite:** copiloto responde em produção com o modelo novo; trocar o modelo é só mudar config.

### Tarefa 0.2: Tetos da demo e contador de uso por clínica
- **Objetivo:** IA ligada na demo pública sem risco de custo, e base para cota/auditoria.
- **Implementação:**
  - [ ] Teto de gasto configurado no provedor + rate limit por IP/sessão nas rotas de IA da demo.
  - [ ] Contador de uso de IA por clínica (chamadas, tokens, custo estimado) persistido e consultável.
  - [ ] Registro de auditoria por chamada: clínica, usuário, tarefa, modelo, tokens, custo, latência, destino da sugestão.
  - [ ] Pré-requisito recomendado: rotação de segredos pendente (senha do banco, fallbacks de JWT, SuperAdmin do seed-prod) antes de divulgar a demo com IA ligada.
- **Aceite:** demo com IA ligada e teto duro; uso por clínica visível; nenhuma chamada sem registro.

---

## Wave 1: Prontuário que se escreve sozinho

### Tarefa 1.1: Backend — estruturador de prontuário
- **Objetivo:** Texto livre do atendimento vira estrutura clínica editável.
- **Implementação:**
  - [ ] Endpoint autenticado e escopado por `clinicId` recebendo texto livre + contexto do pet (espécie/raça/idade/peso/alergias), sanitizado (sem PII).
  - [ ] Prompt com instrução estrita: só estruturar o que foi dito; campo sem informação fica vazio; proibido inventar dado, diagnóstico ou dose não mencionados (prescrição sugerida só a partir do texto, com dose por peso sinalizada para conferência).
  - [ ] Saída JSON estruturada e validada: queixa, anamnese, exame físico, suspeitas, conduta, prescrição sugerida.
  - [ ] Copiloto da Phase 17 como segunda camada sobre o texto estruturado (diferenciais CID-V, exames, alertas).
  - [ ] Auditoria: rascunho gerado vs. texto final salvo (aceito/editado/descartado).
  - [ ] Testes: dado ausente não é inventado; PII não trafega; timeout/fallback devolve fluxo manual.
- **Aceite:** 3 linhas bagunçadas viram prontuário organizado; nada salva sem revisão; resposta percebida < 5s com indicador de progresso.

### Tarefa 1.2: Frontend — "Escrever com IA" no prontuário
- **Objetivo:** Momento "uau" demonstrável em 30 segundos na demo.
- **Implementação:**
  - [ ] Botão sólido "Escrever com IA" ao lado de "Novo registro" no prontuário, linguagem Clinical Sanctuary, modo claro, cores sólidas.
  - [ ] Campo de texto livre (colar/digitar; voz como incremento D-04), campos estruturados editáveis, card do copiloto embutido, rótulo "gerado por IA" visível.
  - [ ] Salvar grava prontuário + auditoria; descartar não grava nada.
  - [ ] Sem IA disponível: formulário manual normal, sem erro feio.
- **Aceite:** fluxo completo na demo com dados fictícios; prints desktop/mobile aprovados pelo Moacir.

---

## Wave 2: Resumo do paciente em 10 segundos

### Tarefa 2.1: Backend — gerador de resumo com cache
- **Objetivo:** Resumo curto e fiel do paciente, custo tendendo a zero.
- **Implementação:**
  - [ ] Endpoint escopado por clínica gerando resumo a partir de prontuário, vacinas, peso, alergias e prescrições existentes.
  - [ ] Cada afirmação referencia a fonte (registro/vacina/peso) para link na UI.
  - [ ] Cache com invalidação quando prontuário, vacina ou peso mudam.
  - [ ] Fallback determinístico sem LLM (montar resumo por template a partir dos dados) quando IA indisponível.
- **Aceite:** resumo só afirma o que existe no banco; regenera após mudança relevante; abertura repetida não chama o provedor.

### Tarefa 2.2: Frontend — resumo no prontuário e na agenda
- **Objetivo:** Sistema que "conhece" o paciente na primeira impressão.
- **Implementação:**
  - [ ] Topo do prontuário: foto do animal, resumo, alergias em badge sólida, próxima vacina, último atendimento.
  - [ ] Card da agenda: resumo ao abrir o agendamento.
  - [ ] Clique numa afirmação leva à fonte no prontuário.
- **Aceite:** abrir o pet mostra o resumo já pronto (cache); prints aprovados.

---

## Wave 3: Radar de retorno automático

### Tarefa 3.1: Backend — rotina semanal supervisionada
- **Objetivo:** Reengajamento deixa de depender de alguém lembrar de abrir a tela.
- **Implementação:**
  - [ ] Job semanal (BullMQ) montando lista: vacina vencida, retorno atrasado, idoso sem check-up, inativo >90 dias.
  - [ ] Mensagens personalizadas geradas (sanitizadas; nomes interpolados localmente), lote aguardando aprovação.
  - [ ] Preferências de lembrete da clínica passam a ser lidas pelo motor (hoje salvam mas não valem).
  - [ ] Opt-out, teto de frequência por tutor e cota de plano respeitados; nenhum envio sem aprovação.
  - [ ] Métrica de retorno: agendamentos/visitas atribuíveis ao lote.
- **Aceite:** lote semanal gerado sozinho; zero envio sem clique de aprovação; retorno mensurável.

### Tarefa 3.2: Frontend — Radar de retorno
- **Objetivo:** IA que gera receita visível para a clínica.
- **Implementação:**
  - [ ] Mensageria → Reengajamento vira "Radar de retorno": lista da semana, preview das mensagens, aprovar lote com um clique.
  - [ ] Card no painel: "N pacientes pra trazer de volta essa semana".
  - [ ] Relatório simples: enviados, agendaram, voltaram.
- **Aceite:** aprovar e disparar em um clique; métrica de retorno visível; prints aprovados.

---

## Critérios de Qualidade e Definition of Done

1. **Compilação e testes:** builds backend/frontend com zero erros; testes novos cobrindo estruturador (não inventa dado), sanitização (zero PII), cache do resumo, aprovação obrigatória do radar e fallback sem IA.
2. **Demo demonstrável:** os três momentos (prepara, escreve, acompanha) executáveis na demo pública com dados fictícios, cada um em ~30 segundos.
3. **Auditoria e custo:** toda chamada registrada; custo por clínica consultável; tetos da demo ativos.
4. **Métricas definidas:** % de prontuários criados com IA, % de sugestões aceitas/editadas, tempo de preenchimento, pacientes reativados por lote, custo de IA por clínica/mês, zero incidentes clínicos atribuíveis a sugestão da IA.
5. **Prints e aprovação:** prints desktop/mobile (modo claro) de cada entrega para o Moacir avaliar antes de merge; deploy só com OK explícito dele.
6. **Riscos e mitigações:** alucinação clínica (só estruturar o dito + revisão obrigatória + auditoria), custo descontrolado (tetos + contador + cache), privacidade (sanitizador + consentimento da clínica), dependência de provedor (modelo como config + fallback manual total).
