import type { ResourceUsageMetrics } from '../../api/billing';
import { Button } from '../ui/button';
import {
  Users,
  Bell,
  HardDrive,
  AlertTriangle,
  Clock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

interface ResourceUsageMeterProps {
  metrics: ResourceUsageMetrics['metrics'];
  onUpgradeClick?: () => void;
}

export function ResourceUsageMeter({
  metrics,
  onUpgradeClick,
}: ResourceUsageMeterProps) {
  const { staff, notifications, storage } = metrics;

  function getStatusColor(percentage: number, isExceeded: boolean) {
    if (isExceeded || percentage >= 90) {
      return {
        bg: 'bg-destructive',
        text: 'text-destructive',
        badgeBg: 'bg-destructive/10',
        badgeBorder: 'border-destructive/30',
      };
    }
    if (percentage >= 70) {
      return {
        bg: 'bg-amber-600 dark:bg-amber-400',
        text: 'text-amber-700 dark:text-amber-400',
        badgeBg: 'bg-amber-500/10',
        badgeBorder: 'border-amber-600/30',
      };
    }
    return {
      bg: 'bg-primary',
      text: 'text-primary',
      badgeBg: 'bg-primary/10',
      badgeBorder: 'border-primary/20',
    };
  }

  function formatResetDate(dateStr: string) {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
      });
    } catch {
      return 'início do próximo mês';
    }
  }

  const staffColor = getStatusColor(staff.percentage, staff.isExceeded);
  const notifColor = getStatusColor(
    notifications.percentage,
    notifications.isExceeded,
  );
  const storageColor = getStatusColor(storage.percentage, storage.isExceeded);

  const hasAnyAlert =
    staff.isExceeded ||
    notifications.isExceeded ||
    storage.isExceeded ||
    staff.percentage >= 85 ||
    notifications.percentage >= 85 ||
    storage.percentage >= 85;

  const resources = [
    {
      icon: Users,
      title: 'Equipe Clínica',
      description: 'Veterinários e funcionários',
      color: staffColor,
      badge: staff.isExceeded ? 'Limite Atingido' : `${staff.percentage}%`,
      used: staff.used,
      limitLabel: `de ${staff.limit} vagas`,
      remaining: `${Math.max(0, staff.limit - staff.used)} disponíveis`,
      percentage: staff.percentage,
      footer: staff.isExceeded ? (
        <>
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-destructive" aria-hidden="true" />
          <span className="font-medium text-destructive">
            Bloqueio ativo para novos cadastros
          </span>
        </>
      ) : (
        <>
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>Assentos disponíveis para equipe</span>
        </>
      ),
    },
    {
      icon: Bell,
      title: 'Notificações Mensais',
      description: 'WhatsApp e E-mail (Mês Atual)',
      color: notifColor,
      badge: notifications.isExceeded
        ? 'Cota Esgotada'
        : `${notifications.percentage}%`,
      used: notifications.used,
      limitLabel: `de ${notifications.limit} disparos`,
      remaining: `${Math.max(0, notifications.limit - notifications.used)} restantes`,
      percentage: notifications.percentage,
      footer: (
        <>
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Cota renova em{' '}
            <strong className="font-medium text-foreground tabular-nums">
              {formatResetDate(notifications.resetDate)}
            </strong>
          </span>
        </>
      ),
    },
    {
      icon: HardDrive,
      title: 'Armazenamento',
      description: 'Laudos, exames e termos em PDF',
      color: storageColor,
      badge: storage.isExceeded ? 'Espaço Cheio' : `${storage.percentage}%`,
      used: storage.usedMB,
      limitLabel: `de ${storage.limitMB >= 1024 ? `${storage.limitMB / 1024} GB` : `${storage.limitMB} MB`}`,
      remaining: `${Math.max(0, Math.round(storage.limitMB - storage.usedMB))} MB livres`,
      percentage: storage.percentage,
      footer: (
        <>
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>Espaço seguro e isolado por clínica</span>
        </>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {hasAnyAlert && onUpgradeClick && (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-3 rounded-lg border border-amber-600/40 bg-amber-500/10 px-4 py-3 text-sm text-foreground sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle
              className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
            <span>
              Você está próximo do limite de um ou mais recursos contratados na sua clínica.
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onUpgradeClick}
            className="h-8 shrink-0 bg-card"
          >
            Fazer Upgrade Agora
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-3">
        {resources.map((resource) => (
          <div key={resource.title} className="space-y-4 bg-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <resource.icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-foreground">
                    {resource.title}
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    {resource.description}
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums ${resource.color.badgeBg} ${resource.color.text} ${resource.color.badgeBorder}`}
              >
                {resource.badge}
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {resource.used.toLocaleString('pt-BR')}{' '}
                  <span className="text-xs font-normal text-muted-foreground">
                    {resource.limitLabel}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {resource.remaining}
                </span>
              </div>
              <div
                className="h-2 w-full overflow-hidden rounded-full bg-secondary"
                role="progressbar"
                aria-label={`${resource.title}: ${resource.percentage}% utilizado`}
                aria-valuenow={Math.min(100, Math.max(0, resource.percentage))}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={`h-full rounded-full transition-[width] duration-150 ease-out-strong ${resource.color.bg}`}
                  style={{
                    width: `${Math.min(100, Math.max(0, resource.percentage))}%`,
                  }}
                />
              </div>
            </div>

            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {resource.footer}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
