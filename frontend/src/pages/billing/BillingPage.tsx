import { useState, useEffect } from 'react';
import { billingApi } from '../../api/billing';
import type { ResourceUsageMetrics } from '../../api/billing';
import { PageHeader } from '../../components/PageHeader';
import { ResourceUsageMeter } from '../../components/billing/ResourceUsageMeter';
import { PlansComparisonModal } from '../../components/billing/PlansComparisonModal';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { SettingsBackLink } from '../settings/settings-shared';
import { extractApiErrorMessage } from '../../api/settings';
import {
  CreditCard,
  Crown,
  HelpCircle,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';

export function BillingPage() {
  const [data, setData] = useState<ResourceUsageMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  async function loadSubscription() {
    setIsLoading(true);
    setError(null);
    try {
      const res = await billingApi.getSubscription();
      setData(res);
    } catch (loadError) {
      setError(extractApiErrorMessage(loadError, 'Não foi possível carregar as informações de faturamento da clínica.'));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let isMounted = true;
    billingApi
      .getSubscription()
      .then((res) => {
        if (isMounted) {
          setData(res);
          setError(null);
        }
      })
      .catch((loadError) => {
        if (isMounted) {
          setError(extractApiErrorMessage(loadError, 'Não foi possível carregar as informações de faturamento da clínica.'));
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  function getPlanIcon(name: string) {
    switch (name?.toLowerCase()) {
      case 'enterprise':
        return <Crown className="h-6 w-6 text-white" aria-hidden="true" />;
      case 'professional':
        return <Sparkles className="h-6 w-6 text-white" aria-hidden="true" />;
      default:
        return <Zap className="h-6 w-6 text-white" aria-hidden="true" />;
    }
  }

  return (
    <div className="space-y-6">
      <SettingsBackLink />
      {/* Header */}
      <PageHeader
        title="Faturamento & Assinatura SaaS"
        description="Acompanhe o consumo de recursos contratados da sua clínica, limites mensais e gerencie seu plano de assinatura."
        badge="Gestão SaaS"
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadSubscription}
              disabled={isLoading}
              className="h-9 gap-1.5"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Atualizar
            </Button>
            <Button
              size="sm"
              onClick={() => setIsModalOpen(true)}
              disabled={!data}
              className="h-9 gap-1.5"
            >
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              Trocar de Plano
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-border bg-card px-6 py-16" aria-busy="true">
          <Loader2 className="mb-3 h-6 w-6 animate-spin text-primary" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">
            Carregando cotas e faturamento da clínica...
          </p>
        </div>
      ) : error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border alert-danger px-4 py-3 text-sm font-medium text-foreground">
          <span>{error}</span>
          <Button size="sm" variant="outline" onClick={loadSubscription}>
            Tentar Novamente
          </Button>
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* Card de Resumo do Plano Atual */}
          <Card className="border-border bg-card">
            <CardContent className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg icon-primary">
                  {getPlanIcon(data.plan.name)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground">
                      Plano {data.plan.name}
                    </h2>
                    <span className="inline-flex items-center gap-1.5 rounded-full border badge-primary px-2.5 py-0.5 text-xs font-medium">
                      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                      Assinatura Ativa
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    ID da Assinatura: <span className="font-mono text-[11px] tabular-nums">{data.subscriptionId}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto">
                <Button
                  size="sm"
                  onClick={() => setIsModalOpen(true)}
                  className="h-9"
                >
                  Fazer Upgrade / Trocar
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Medidores de Recursos (Resource Usage Meter) */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
              <ShieldCheck className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Consumo de Recursos & Limites Contratados
            </h3>
            <ResourceUsageMeter
              metrics={data.metrics}
              onUpgradeClick={() => setIsModalOpen(true)}
            />
          </div>

          {/* Seção Informativa de Políticas SaaS */}
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-3">
            <div className="space-y-2 bg-card p-5">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <HelpCircle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                Como funcionam as cotas de equipe?
              </h4>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Cada veterinário ou recepcionista cadastrado com acesso ao sistema ocupa 1 assento de equipe. Ao atingir o teto contratado, novos convites são temporariamente bloqueados até que seja feito o upgrade ou exclusão de membros inativos.
              </p>
            </div>

            <div className="space-y-2 bg-card p-5">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <HelpCircle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                Renovação mensal de notificações
              </h4>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Os envios de lembretes via Meta WhatsApp Oficial e E-mail são contabilizados mensalmente e resetados automaticamente no primeiro dia de cada mês às 00:00 UTC. Lembretes manuais e agendamentos respeitam o mesmo teto.
              </p>
            </div>

            <div className="space-y-2 bg-card p-5">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <HelpCircle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                Armazenamento de exames e laudos
              </h4>
              <p className="text-sm leading-relaxed text-muted-foreground">
                PDFs, imagens médicas e termos de consentimento assinados ficam armazenados em servidores isolados para cada clínica. O espaço total contratado pode ser expandido a qualquer momento sem interrupção dos serviços.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
          <p className="text-sm font-semibold text-foreground">Nenhuma assinatura encontrada</p>
          <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
            O servidor não retornou plano nem cotas para esta clínica. Atualize a página ou fale com o suporte.
          </p>
          <Button size="sm" variant="outline" onClick={loadSubscription} className="mt-4">
            Atualizar
          </Button>
        </div>
      )}

      {/* Modal de Comparação e Troca de Planos */}
      {isModalOpen && data && (
        <PlansComparisonModal
          currentPlanId={data.plan.id}
          onClose={() => setIsModalOpen(false)}
          onPlanChanged={loadSubscription}
        />
      )}
    </div>
  );
}
