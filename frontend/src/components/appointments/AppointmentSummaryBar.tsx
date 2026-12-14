import { CalendarDays, CheckCircle2, Clock, XCircle } from 'lucide-react'
import type { ComponentType } from 'react'
import type { Appointment } from '../../lib/api'

type AppointmentSummaryBarProps = {
  appointments: Appointment[]
  visibleCount: number
}

export function AppointmentSummaryBar({ appointments, visibleCount }: AppointmentSummaryBarProps) {
  const scheduled = appointments.filter((appointment) => appointment.status === 'SCHEDULED').length
  const completed = appointments.filter((appointment) => appointment.status === 'COMPLETED').length
  const cancelled = appointments.filter((appointment) => appointment.status === 'CANCELLED').length

  return (
    <section
      aria-label="Resumo da agenda"
      className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border xl:grid-cols-4"
    >
      <Metric icon={CalendarDays} label="Visíveis" value={visibleCount} iconClassName="text-muted-foreground" />
      <Metric icon={Clock} label="Agendadas" value={scheduled} iconClassName="text-primary" />
      <Metric icon={CheckCircle2} label="Concluídas" value={completed} iconClassName="text-emerald-600 dark:text-emerald-400" />
      <Metric icon={XCircle} label="Canceladas" value={cancelled} iconClassName="text-rose-600 dark:text-rose-400" />
    </section>
  )
}

function Metric({
  icon: Icon,
  label,
  value,
  iconClassName,
}: {
  icon: ComponentType<{ className?: string }>
  label: string
  value: number
  iconClassName: string
}) {
  return (
    <div className="space-y-1.5 bg-card p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Icon className={`h-4 w-4 shrink-0 ${iconClassName}`} />
        {label}
      </p>
      <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">{value}</p>
    </div>
  )
}
