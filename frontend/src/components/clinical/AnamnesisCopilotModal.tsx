import { useState } from 'react';
import {
  Sparkles,
  Loader2,
  AlertTriangle,
  ClipboardCopy,
  Check,
  Stethoscope,
  Activity,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { Button } from '../ui/button';
import {
  aiApi,
  type ClinicalCopilotSuggestion,
  type DiagnosticHypothesis,
  type RecommendedExam,
} from '../../lib/api';

interface AnamnesisCopilotModalProps {
  isOpen: boolean;
  onClose: () => void;
  petId: string;
  petName: string;
  currentContent?: string;
  onApplyToRecord: (formattedContent: string) => void;
}

export function AnamnesisCopilotModal({
  isOpen,
  onClose,
  petId,
  petName,
  currentContent = '',
  onApplyToRecord,
}: AnamnesisCopilotModalProps) {
  const [symptoms, setSymptoms] = useState(currentContent);
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [suggestion, setSuggestion] =
    useState<ClinicalCopilotSuggestion | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleConsultCopilot() {
    if (!symptoms.trim()) {
      setErrorMsg('Descreva os sintomas ou queixa do paciente para consultar o Copilot.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setCopied(false);

    try {
      const result = await aiApi.suggestCopilot(
        petId,
        symptoms,
        additionalNotes.trim() ? additionalNotes : undefined,
      );
      setSuggestion(result);
    } catch (err: any) {
      setErrorMsg(
        'Assistente de IA temporariamente indisponível. Tente novamente em instantes.',
      );
    } finally {
      setLoading(false);
    }
  }

  function formatFormattedText(sug: ClinicalCopilotSuggestion): string {
    const lines: string[] = [];

    lines.push(`[AVALIAÇÃO DO COPILOT IA - URGÊNCIA: ${sug.urgencyLevel}]`);
    lines.push(`Resumo: ${sug.summary}`);
    lines.push('');

    if (sug.differentialDiagnoses && sug.differentialDiagnoses.length > 0) {
      lines.push('HIPÓTESES DIAGNÓSTICAS (CID-V):');
      sug.differentialDiagnoses.forEach((d) => {
        lines.push(`• ${d.name} (${d.cidV}) [Probabilidade: ${d.probability}]`);
        lines.push(`  Justificativa: ${d.justification}`);
      });
      lines.push('');
    }

    if (sug.recommendedExams && sug.recommendedExams.length > 0) {
      lines.push('EXAMES RECOMENDADOS:');
      sug.recommendedExams.forEach((e) => {
        lines.push(`• [${e.priority}] ${e.name} - Motivo: ${e.reason}`);
      });
      lines.push('');
    }

    if (sug.riskAlerts && sug.riskAlerts.length > 0) {
      lines.push('ALERTAS DE RISCO:');
      sug.riskAlerts.forEach((r) => lines.push(`⚠️ ${r}`));
      lines.push('');
    }

    if (sug.suggestedConduct && sug.suggestedConduct.length > 0) {
      lines.push('CONDUTAS SUGERIDAS:');
      sug.suggestedConduct.forEach((c) => lines.push(`- ${c}`));
    }

    return lines.join('\n');
  }

  function handleApply() {
    if (!suggestion) return;
    const formatted = formatFormattedText(suggestion);
    onApplyToRecord(formatted);
    setCopied(true);
    setTimeout(() => {
      onClose();
    }, 600);
  }

  const urgencyBadgeStyle = (level: string) => {
    switch (level) {
      case 'CRITICAL':
        return 'badge-danger';
      case 'HIGH':
        return 'badge-warning';
      case 'MEDIUM':
        return 'badge-info';
      default:
        return 'badge-success';
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="border-b border-border pb-3">
          <DialogTitle className="flex items-center gap-2 font-heading text-lg font-semibold tracking-[-0.02em] text-foreground">
            <span className="rounded-lg border icon-primary p-1.5">
              <Sparkles className="h-5 w-5" />
            </span>
            Copilot de Anamnese & Apoio Diagnóstico
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
            Apoio à decisão clínica para <strong>{petName}</strong> baseado em literatura veterinária e correlação CID-V. Dados sanitizados com conformidade LGPD.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Seção de Entrada de Sintomas */}
          <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-4">
            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <Stethoscope className="h-3.5 w-3.5 text-primary" />
                Sintomas e Queixa Principal
              </span>
              <textarea
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                placeholder="Ex: Vômito persistente há 24h, apatia, fezes pastosas, recusa de ração..."
                className="min-h-[85px] w-full rounded-lg border border-input bg-card px-3 py-2 text-sm leading-relaxed text-foreground transition-[border-color] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-muted-foreground">
                Observações ou Suspeitas Preliminares (Opcional)
              </span>
              <input
                type="text"
                value={additionalNotes}
                onChange={(e) => setAdditionalNotes(e.target.value)}
                placeholder="Ex: Ingestão de corpo estranho há 2 dias, histórico de atopia..."
                className="h-9 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground transition-[border-color] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
              />
            </label>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-muted-foreground">
                Alimentado por Groq Llama 3.1 70B • Timeout 15s • Pseudonimização LGPD ativa
              </span>
              <Button
                type="button"
                onClick={handleConsultCopilot}
                disabled={loading || !symptoms.trim()}
                className="shrink-0 gap-1.5"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Analisando caso clínico...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Gerar Hipóteses & Conduta
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Mensagem de Erro Amigável */}
          {errorMsg && (
            <div className="flex items-center gap-2.5 rounded-lg border alert-danger px-4 py-3 text-sm font-medium text-foreground animate-in fade-in-0 duration-200" role="alert">
              <XCircle className="h-4 w-4 shrink-0 text-destructive" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Resultado da Sugestão da IA */}
          {suggestion && (
            <div className="space-y-4 animate-in fade-in-0 duration-200">
              {/* Card de Resumo e Urgência */}
              <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center">
                <div className="space-y-0.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Resumo do Quadro Clínico
                  </span>
                  <p className="text-sm font-medium leading-relaxed text-foreground">
                    {suggestion.summary}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${urgencyBadgeStyle(
                      suggestion.urgencyLevel,
                    )}`}
                  >
                    Urgência: {suggestion.urgencyLevel}
                  </span>
                  {suggestion.source === 'FALLBACK' && (
                    <span className="inline-flex items-center rounded-full border badge-neutral px-2 py-0.5 text-xs font-medium">
                      Modo Offline
                    </span>
                  )}
                </div>
              </div>

              {/* Grid: Hipóteses Diagnósticas CID-V */}
              <div className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                  <Activity className="h-4 w-4 text-primary" />
                  Hipóteses Diagnósticas Diferenciais (CID-V)
                </h4>
                <div className="grid gap-2 sm:grid-cols-2">
                  {suggestion.differentialDiagnoses.map(
                    (d: DiagnosticHypothesis, idx: number) => (
                      <div
                        key={idx}
                        className="flex flex-col justify-between space-y-2 rounded-lg border border-border bg-card p-3 transition-[border-color] duration-150 ease-out-strong hover:border-primary/40"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold leading-snug text-foreground">
                              {d.name}
                            </span>
                            <span
                              className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold ${
                                d.probability === 'ALTA'
                                  ? 'badge-danger'
                                  : d.probability === 'MEDIA'
                                  ? 'badge-warning'
                                  : 'badge-success'
                              }`}
                            >
                              {d.probability}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {d.justification}
                          </p>
                        </div>
                        <div className="flex items-center justify-between border-t border-border pt-2 text-xs">
                          <span className="select-all rounded-md border badge-primary px-2 py-0.5 font-mono text-xs font-medium tabular-nums">
                            {d.cidV}
                          </span>
                        </div>
                      </div>
                    ),
                  )}
                </div>
              </div>

              {/* Grid: Exames Recomendados */}
              <div className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                  <Stethoscope className="h-4 w-4 text-primary" />
                  Exames Complementares Sugeridos
                </h4>
                <div className="grid gap-2 sm:grid-cols-2">
                  {suggestion.recommendedExams.map(
                    (e: RecommendedExam, idx: number) => (
                      <div
                        key={idx}
                        className="flex items-start justify-between gap-2 rounded-lg border border-border bg-card p-3"
                      >
                        <div className="space-y-0.5">
                          <span className="block text-sm font-semibold text-foreground">
                            {e.name}
                          </span>
                          <span className="block text-xs leading-relaxed text-muted-foreground">
                            {e.reason}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold ${
                            e.priority === 'ESSENCIAL'
                              ? 'badge-primary'
                              : 'badge-neutral'
                          }`}
                        >
                          {e.priority}
                        </span>
                      </div>
                    ),
                  )}
                </div>
              </div>

              {/* Alertas de Risco */}
              {suggestion.riskAlerts && suggestion.riskAlerts.length > 0 && (
                <div className="space-y-1 rounded-lg border alert-warning p-3">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-amber-700">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Alertas de Fatores de Risco & Contraindicações
                  </span>
                  <ul className="list-inside list-disc space-y-0.5 text-sm leading-relaxed text-amber-900">
                    {suggestion.riskAlerts.map((alert: string, idx: number) => (
                      <li key={idx}>{alert}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Condutas Sugeridas */}
              {suggestion.suggestedConduct &&
                suggestion.suggestedConduct.length > 0 && (
                  <div className="space-y-1 rounded-lg border alert-success p-3">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Condutas Terapêuticas & Suporte Imediato
                    </span>
                    <ul className="list-inside list-disc space-y-0.5 text-sm leading-relaxed text-emerald-900">
                      {suggestion.suggestedConduct.map(
                        (conduct: string, idx: number) => (
                          <li key={idx}>{conduct}</li>
                        ),
                      )}
                    </ul>
                  </div>
                )}

              {/* Botões de Ação do Modal */}
              <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onClose}
                  >
                  Fechar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleApply}
                  disabled={copied}
                  className="gap-1.5"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copiado para o Prontuário!
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="h-3.5 w-3.5" />
                      Copiar Hipóteses para o Prontuário
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
