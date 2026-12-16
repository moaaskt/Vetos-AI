import { useState, useEffect } from 'react';
import type { SaaSPlan } from '../../api/billing';
import { billingApi } from '../../api/billing';
import { extractApiErrorMessage } from '../../api/settings';
import { Modal } from '../Modal';
import { Button } from '../ui/button';
import {
  Check,
  Crown,
  Loader2,
  Sparkles,
  Zap,
} from 'lucide-react';

interface PlansComparisonModalProps {
  currentPlanId: string;
  onClose: () => void;
  onPlanChanged: () => void;
}

export function PlansComparisonModal({
  currentPlanId,
  onClose,
  onPlanChanged,
}: PlansComparisonModalProps) {
  const [plans, setPlans] = useState<SaaSPlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [changingPlanId, setChangingPlanId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    async function loadPlans() {
      setIsLoading(true);
      try {
        const data = await billingApi.getPlans();
        setPlans(data);
      } catch (loadError) {
        setFeedback({
          type: 'error',
          text: extractApiErrorMessage(loadError, 'Não foi possível carregar os planos disponíveis.'),
        });
      } finally {
        setIsLoading(false);
      }
    }
    loadPlans();
  }, []);

  async function handleSelectPlan(plan: SaaSPlan) {
    if (plan.id === currentPlanId) return;

    setChangingPlanId(plan.id);
    setFeedback(null);
    try {
      const res = await billingApi.changePlan(plan.id);
      setFeedback({
        type: 'success',
        text: res.message || `Plano alterado para ${plan.name} com sucesso!`,
      });
      setTimeout(() => {
        onPlanChanged();
        onClose();
      }, 1200);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: extractApiErrorMessage(err, 'Falha ao alterar o plano da clínica.'),
      });
      setChangingPlanId(null);
    }
  }

  function formatStorage(mb: number) {
    if (mb >= 1024) {
      return `${mb / 1024} GB`;
    }
    return `${mb} MB`;
  }

  function getFeatureLabel(key: string) {
    const labels: Record<string, string> = {
      email_notifications: 'Notificações por E-mail (SMTP)',
      whatsapp_notifications: 'WhatsApp Oficial (Meta Cloud API)',
      calendar: 'Agenda de Consultas e Vacinas',
      analytics: 'Relatórios Operacionais e Retorno',
      signatures: 'Assinatura Digital de Termos e Laudos',
      ai_copilot: 'AI Copilot Veterinário',
    };
    return labels[key] || key;
  }

  function getPlanIcon(name: string) {
    switch (name?.toLowerCase()) {
      case 'enterprise':
        return <Crown className="h-5 w-5 text-primary" aria-hidden="true" />;
      case 'professional':
        return <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />;
      default:
        return <Zap className="h-5 w-5 text-primary" aria-hidden="true" />;
    }
  }

  return (
    <Modal title="Planos de Assinatura VetOS AI" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-muted-foreground">
          Escolha o plano que melhor atende à escala de atendimento da sua clínica veterinária.
        </p>

        {feedback && (
          <div
            role={feedback.type === 'success' ? 'status' : 'alert'}
            className={`rounded-lg border px-4 py-3 text-sm font-medium text-foreground ${
              feedback.type === 'success'
                ? 'alert-success'
                : 'alert-danger'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {isLoading ? (
          <div className="flex flex-col items-center justify-center p-8 space-y-2">
            <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
            <span className="text-sm text-muted-foreground">Carregando planos...</span>
          </div>
        ) : plans.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
            Nenhum plano disponível no momento. Tente novamente mais tarde.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {plans.map((plan) => {
              const isCurrent = plan.id === currentPlanId;
              const isChanging = changingPlanId === plan.id;

              return (
                <div
                  key={plan.id}
                  className={`flex flex-col justify-between rounded-lg border p-4 transition-[border-color] duration-150 ease-out-strong ${
                    isCurrent
                      ? 'surface-selected'
                      : 'border-border bg-card hover:border-primary/40'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 font-heading text-lg font-semibold tracking-tight text-foreground">
                        {getPlanIcon(plan.name)}
                        <span>{plan.name}</span>
                      </div>
                      {isCurrent && (
                        <span className="inline-flex shrink-0 items-center rounded-full badge-primary px-2 py-0.5 text-xs font-medium">
                          Plano Atual
                        </span>
                      )}
                    </div>

                    {/* Cotas Resumidas */}
                    <div className="space-y-1.5 border-y border-border py-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Equipe:</span>
                        <span className="font-medium text-foreground tabular-nums">
                          {plan.maxStaffSeats >= 999 ? 'Ilimitado' : `Até ${plan.maxStaffSeats} membros`}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Notificações:</span>
                        <span className="font-medium text-foreground tabular-nums">
                          {plan.maxNotifications >= 99999 ? 'Ilimitado' : `${plan.maxNotifications}/mês`}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Armazenamento:</span>
                        <span className="font-medium text-foreground tabular-nums">
                          {formatStorage(plan.maxStorage)}
                        </span>
                      </div>
                    </div>

                    {/* Features List */}
                    <div className="space-y-2 text-sm">
                      <p className="text-xs font-medium text-muted-foreground">
                        Recursos inclusos:
                      </p>
                      <ul className="space-y-1.5">
                        {(plan.features ?? []).map((feat, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground"
                          >
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                            <span>{getFeatureLabel(feat)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="mt-2 border-t border-border pt-4">
                    <Button
                      size="sm"
                      variant={isCurrent ? 'outline' : 'default'}
                      disabled={isCurrent || isChanging || changingPlanId !== null}
                      onClick={() => handleSelectPlan(plan)}
                      className="h-9 w-full"
                    >
                      {isChanging ? (
                        <>
                          <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                          Atualizando...
                        </>
                      ) : isCurrent ? (
                        'Seu Plano Ativo'
                      ) : (
                        'Mudar para este Plano'
                      )}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
