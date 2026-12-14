import { useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { VaccineRemindersQueue } from '../components/vaccines/VaccineRemindersQueue';
import { VaccineConversionStats } from '../components/vaccines/VaccineConversionStats';
import { VaccineProtocolsPage } from './settings/VaccineProtocolsPage';
import { Button } from '../components/ui/button';
import {
  BarChart3,
  BellRing,
  CalendarCheck,
  CheckCircle2,
  Layers,
  MessageSquare,
  ShieldCheck,
  Syringe,
} from 'lucide-react';
import { Link } from 'react-router-dom';

export function VaccinesManagementPage() {
  const [activeTab, setActiveTab] = useState<'reminders' | 'analytics' | 'protocols'>('reminders');
  const [refreshStatsTrigger, setRefreshStatsTrigger] = useState(0);

  function handleReminderDispatched() {
    setRefreshStatsTrigger((prev) => prev + 1);
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Gestão de Imunização e Vacinas"
        description="Fila operacional de vacinas, observabilidade dos lembretes automáticos (Meta WhatsApp & E-mail) e saúde preventiva de pacientes."
        badge="Saúde Preventiva"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/settings/messaging" className="flex-1 sm:flex-none">
              <Button variant="outline" className="h-10 w-full gap-2">
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                Configurar Mensageria
              </Button>
            </Link>
            <Button
              onClick={() => setActiveTab('protocols')}
              className="h-10 flex-1 gap-2 sm:flex-none"
            >
              <Syringe className="h-4 w-4" aria-hidden="true" />
              Protocolos Vacinais
            </Button>
          </div>
        }
      />

      {/* Tabs Navigation */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-border" role="tablist" aria-label="Seções de vacinas">
        <button
          type="button"
          role="tab"
          onClick={() => setActiveTab('reminders')}
          aria-selected={activeTab === 'reminders'}
          className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-[color,border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 ${
            activeTab === 'reminders'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <BellRing className="h-4 w-4" />
          Fila de Lembretes & Disparos
        </button>

        <button
          type="button"
          role="tab"
          onClick={() => setActiveTab('analytics')}
          aria-selected={activeTab === 'analytics'}
          className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-[color,border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 ${
            activeTab === 'analytics'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          Métricas de Conversão
        </button>

        <button
          type="button"
          role="tab"
          onClick={() => setActiveTab('protocols')}
          aria-selected={activeTab === 'protocols'}
          className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-[color,border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 ${
            activeTab === 'protocols'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Layers className="h-4 w-4" />
          Protocolos da Clínica
        </button>
      </div>

      {/* Tab Contents */}
      {activeTab === 'reminders' && (
        <div className="space-y-6">
          {/* Quick Metrics Summary Bar */}
          <VaccineConversionStats onRefreshTrigger={refreshStatsTrigger} />

          {/* Operational Queue Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
                  <CalendarCheck className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  Fila de Doses & Intervenção Manual
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Pacientes com vencimento em janelas D0 (Hoje), D-1 (Amanhã), D-7 (Próxima semana) ou com imunização atrasada.
                </p>
              </div>
            </div>

            <VaccineRemindersQueue onRefreshStats={handleReminderDispatched} />
          </div>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <VaccineConversionStats onRefreshTrigger={refreshStatsTrigger} />

          {/* Clinical Insights Card */}
          <div className="grid divide-y divide-border overflow-hidden rounded-lg border border-border bg-card md:grid-cols-2 md:divide-x md:divide-y-0">
            <div className="space-y-3 p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                Como funciona o Motor de Vacinas
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Diariamente às <strong>02:00 UTC</strong>, o sistema varre a agenda de imunizações de todos os pacientes ativos da clínica. Doses que vencem hoje (D0), amanhã (D-1) e em 7 dias (D-7) são enfileiradas automaticamente no BullMQ e disparadas via <strong>Meta WhatsApp Cloud API v20.0</strong> ou <strong>E-mail</strong> para os tutores.
              </p>
              <div className="flex items-start gap-2 text-xs font-medium leading-relaxed text-foreground">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                Deduplicação automática previne envio repetido para a mesma dose.
              </div>
            </div>

            <div className="space-y-3 p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <BellRing className="h-4 w-4 text-primary" aria-hidden="true" />
                Boas Práticas de Retenção Vacinal
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                A taxa de conversão calcula a proporção de doses que foram notificadas e efetivamente aplicadas na clínica dentro da janela esperada. Intervenções ativas por mensagem direta no WhatsApp com pacientes em <em>Atraso Crítico (&gt;15 dias)</em> aumentam a adesão em até 40%.
              </p>
              <div className="flex items-start gap-2 text-xs font-medium leading-relaxed text-foreground">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                Dispare lembretes manuais diretamente pela tabela de fila para recuperar tutores inativos.
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'protocols' && (
        <div>
          <VaccineProtocolsPage />
        </div>
      )}
    </div>
  );
}
