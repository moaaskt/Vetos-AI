import { useState, useEffect } from 'react';
import { vaccinesApi } from '../../api/vaccines';
import type { VaccineConversionStats as VaccineConversionStatsType } from '../../api/vaccines';
import { Button } from '../ui/button';
import { Skeleton } from '../ui/skeleton';
import {
  AlertCircle,
  Bell,
  Percent,
  RefreshCw,
  ShieldAlert,
  Syringe,
} from 'lucide-react';

interface VaccineConversionStatsProps {
  onRefreshTrigger?: number;
}

const periodButtonClass =
  'min-h-9 rounded-md px-3 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97]';

export function VaccineConversionStats({ onRefreshTrigger }: VaccineConversionStatsProps) {
  const [stats, setStats] = useState<VaccineConversionStatsType | null>(null);
  const [selectedDays, setSelectedDays] = useState<number>(30);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadStats() {
    setIsLoading(true);
    setError(null);
    try {
      const data = await vaccinesApi.getConversionStats(selectedDays);
      setStats(data);
    } catch {
      setError('Falha ao carregar indicadores de conversão vacinal.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadStats();
  }, [selectedDays, onRefreshTrigger]);

  return (
    <section aria-label="Indicadores de conversão vacinal" className="overflow-hidden rounded-lg border border-border bg-card">
      {/* Header com Seletor de Período */}
      <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-foreground">
            Desempenho da Imunização Preventiva
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Monitoramento de retorno à clínica e efetividade dos lembretes automáticos
          </p>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <div className="flex items-center gap-0.5 rounded-lg border border-border bg-muted/50 p-0.5" role="group" aria-label="Período das métricas">
            <button
              type="button"
              aria-pressed={selectedDays === 30}
              onClick={() => setSelectedDays(30)}
              className={`${periodButtonClass} ${selectedDays === 30 ? 'bg-card font-semibold text-foreground ring-1 ring-border' : 'text-muted-foreground hover:text-foreground'}`}
            >
              Últimos 30 dias
            </button>
            <button
              type="button"
              aria-pressed={selectedDays === 90}
              onClick={() => setSelectedDays(90)}
              className={`${periodButtonClass} ${selectedDays === 90 ? 'bg-card font-semibold text-foreground ring-1 ring-border' : 'text-muted-foreground hover:text-foreground'}`}
            >
              Últimos 90 dias
            </button>
          </div>

          <Button
            size="sm"
            variant="ghost"
            onClick={loadStats}
            title="Atualizar métricas"
            aria-label="Atualizar métricas"
            className="h-9 w-9 p-0"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-3 bg-card p-5">
              <Skeleton className="h-4 w-1/2 rounded bg-muted" />
              <Skeleton className="h-8 w-3/4 rounded bg-muted" />
              <Skeleton className="h-3 w-2/3 rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm font-medium text-foreground">
          <span className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
            {error}
          </span>
          <Button size="sm" variant="outline" className="h-9" onClick={loadStats}>
            Recarregar
          </Button>
        </div>
      ) : stats ? (
        <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2 lg:grid-cols-4">
          {/* Doses Aplicadas */}
          <div className="space-y-1.5 bg-card p-5">
            <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Syringe className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              Doses Aplicadas
            </p>
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {stats.appliedDosesCount}
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Registradas nos últimos {stats.days} dias
            </p>
          </div>

          {/* Lembretes Notificados */}
          <div className="space-y-1.5 bg-card p-5">
            <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Bell className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              Lembretes Notificados
            </p>
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {stats.totalNotificationsSent}
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Disparos via WhatsApp & E-mail
            </p>
          </div>

          {/* Taxa de Conversão Vacinal */}
          <div className="space-y-1.5 bg-card p-5">
            <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Percent className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              Taxa de Retorno (Conversão)
            </p>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {stats.conversionRate}%
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                ({stats.appliedAfterNotificationCount} de {stats.notifiedVaccinesCount} notificadas)
              </span>
            </p>
            <div
              role="progressbar"
              aria-label="Taxa de retorno"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(100, Math.max(0, stats.conversionRate))}
              className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out-strong"
                style={{ width: `${Math.min(100, Math.max(0, stats.conversionRate))}%` }}
              />
            </div>
          </div>

          {/* Atrasos Críticos */}
          <div className={`space-y-1.5 p-5 ${stats.criticalOverdueCount > 0 ? 'bg-rose-500/5' : 'bg-card'}`}>
            <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <ShieldAlert
                className={`h-4 w-4 shrink-0 ${stats.criticalOverdueCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-muted-foreground'}`}
                aria-hidden="true"
              />
              Atraso Crítico (&gt;15 dias)
            </p>
            <p
              className={`text-2xl font-semibold tracking-tight tabular-nums ${
                stats.criticalOverdueCount > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-foreground'
              }`}
            >
              {stats.criticalOverdueCount}
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Total em atraso no sistema: <strong className="font-semibold text-foreground tabular-nums">{stats.overdueCount}</strong> doses
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
