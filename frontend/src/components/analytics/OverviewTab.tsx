import {
  CalendarDays,
  Users,
  PawPrint,
  ShieldAlert,
  Clock,
  UserMinus,
  Mail,
  CheckCircle,
  XCircle,
  PhoneCall,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../ui/card'
import type { AnalyticsOverview } from '../../lib/api'

interface OverviewTabProps {
  data: AnalyticsOverview
}

export function OverviewTab({ data }: OverviewTabProps) {
  const totalAppointmentsStatus =
    data.appointmentsByStatus.SCHEDULED +
    data.appointmentsByStatus.COMPLETED +
    data.appointmentsByStatus.CANCELLED

  const getPercentage = (value: number) => {
    if (totalAppointmentsStatus === 0) return 0
    return Math.round((value / totalAppointmentsStatus) * 100)
  }

  const totalNotifications = data.notificationsLast7Days.sent + data.notificationsLast7Days.failed

  const metrics = [
    {
      label: 'Consultas Hoje',
      badge: 'Hoje',
      value: data.appointmentsToday,
      unit: 'agendadas',
      icon: CalendarDays,
      attention: false,
    },
    {
      label: 'Tutores Cadastrados',
      badge: 'Total',
      value: data.totalClients,
      unit: 'responsáveis',
      icon: Users,
      attention: false,
    },
    {
      label: 'Pacientes Ativos',
      badge: 'Pacientes',
      value: data.totalPets,
      unit: 'animais',
      icon: PawPrint,
      attention: false,
    },
    {
      label: 'Vacinas nos Próximos 7 Dias',
      badge: 'Atenção',
      value: data.upcomingVaccinesNext7Days,
      unit: 'doses vencendo',
      icon: ShieldAlert,
      attention: true,
    },
  ]

  const statusRows = [
    {
      label: 'Agendadas (Scheduled)',
      value: data.appointmentsByStatus.SCHEDULED,
      barClass: 'bg-muted-foreground/60',
    },
    {
      label: 'Concluídas (Completed)',
      value: data.appointmentsByStatus.COMPLETED,
      barClass: 'bg-primary',
    },
    {
      label: 'Canceladas (Cancelled)',
      value: data.appointmentsByStatus.CANCELLED,
      barClass: 'bg-destructive',
    },
  ]

  const channelRows = [
    {
      label: 'Correio Eletrônico (Email)',
      value: data.notificationsLast7Days.byChannel.EMAIL,
      icon: Mail,
      barClass: 'bg-muted-foreground/60',
    },
    {
      label: 'WhatsApp',
      value: data.notificationsLast7Days.byChannel.WHATSAPP,
      icon: PhoneCall,
      barClass: 'bg-primary',
    },
  ]

  return (
    <div className="space-y-6">
      <section
        aria-label="Indicadores principais"
        className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4"
      >
        {metrics.map((metric) => (
          <div key={metric.label} className="space-y-2 bg-card p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <metric.icon
                  className={`h-4 w-4 shrink-0 ${metric.attention ? 'text-amber-600 dark:text-amber-400' : ''}`}
                  aria-hidden="true"
                />
                {metric.label}
              </p>
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${
                  metric.attention
                    ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                    : 'bg-secondary text-muted-foreground'
                }`}
              >
                {metric.attention && (
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-600 dark:bg-amber-400" aria-hidden="true" />
                )}
                {metric.badge}
              </span>
            </div>
            <p className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">
              {metric.value.toLocaleString('pt-BR')}
            </p>
            <p className="text-xs text-muted-foreground">{metric.unit}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
              <Clock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Agendamentos & Fluxo
            </CardTitle>
            <CardDescription className="text-xs">
              Detalhamento dos agendamentos efetuados e taxa de comparecimento
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 p-5">
            <div className="grid grid-cols-2 divide-x divide-border rounded-lg border border-border">
              <div className="space-y-1 p-4">
                <span className="block text-xs font-medium text-muted-foreground">
                  Agendados para esta Semana
                </span>
                <span className="block text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {data.appointmentsThisWeek.toLocaleString('pt-BR')}
                </span>
              </div>
              <div className="space-y-1 p-4">
                <span className="block text-xs font-medium text-muted-foreground">
                  Clientes Sem Consultas (90d)
                </span>
                <span className="flex items-center gap-1.5 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  <UserMinus className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  {data.inactiveClients90Days.toLocaleString('pt-BR')}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-foreground">Distribuição por Status (Geral)</h3>
              {statusRows.map((row) => (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex justify-between gap-3 text-xs font-medium">
                    <span className="text-muted-foreground">{row.label}</span>
                    <span className="text-foreground tabular-nums">
                      {row.value.toLocaleString('pt-BR')} ({getPercentage(row.value)}%)
                    </span>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden rounded-full bg-secondary"
                    role="img"
                    aria-label={`${row.label}: ${getPercentage(row.value)}%`}
                  >
                    <div
                      className={`h-full rounded-full transition-[width] duration-150 ease-out-strong ${row.barClass}`}
                      style={{ width: `${getPercentage(row.value)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
              <Mail className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Notificações (Últimos 7 dias)
            </CardTitle>
            <CardDescription className="text-xs">
              Histórico de entrega de lembretes e alertas automáticos
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 p-5">
            <div className="grid grid-cols-2 divide-x divide-border rounded-lg border border-border">
              <div className="flex items-center gap-3 p-4">
                <CheckCircle className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <span className="block text-xs font-medium text-muted-foreground">Enviadas</span>
                  <span className="block text-xl font-semibold tracking-tight text-foreground tabular-nums">
                    {data.notificationsLast7Days.sent.toLocaleString('pt-BR')}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3 p-4">
                <XCircle className="h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
                <div>
                  <span className="block text-xs font-medium text-muted-foreground">Falhas</span>
                  <span className="block text-xl font-semibold tracking-tight text-foreground tabular-nums">
                    {data.notificationsLast7Days.failed.toLocaleString('pt-BR')}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-foreground">Canais Utilizados</h3>
              {channelRows.map((row) => {
                const percentage =
                  totalNotifications > 0 ? (row.value / totalNotifications) * 100 : 0
                return (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex justify-between gap-3 text-xs font-medium">
                      <span className="flex items-center gap-1.5 text-muted-foreground">
                        <row.icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {row.label}
                      </span>
                      <span className="text-foreground tabular-nums">
                        {row.value.toLocaleString('pt-BR')} envios
                      </span>
                    </div>
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-secondary"
                      role="img"
                      aria-label={`${row.label}: ${Math.round(percentage)}%`}
                    >
                      <div
                        className={`h-full rounded-full transition-[width] duration-150 ease-out-strong ${row.barClass}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
