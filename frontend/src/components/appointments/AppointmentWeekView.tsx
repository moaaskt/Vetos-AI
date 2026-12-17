import { isSameDay } from 'date-fns'
import type { Appointment, AppointmentStatus } from '../../lib/api'
import { AppointmentCard } from './AppointmentCard'
import { appointmentsForDay, buildWeekDays, formatCompactDate } from './calendar-helpers'

type AppointmentWeekViewProps = {
  selectedDate: Date
  appointments: Appointment[]
  onStatusChange: (appointmentId: string, status: AppointmentStatus) => void
  updatingAppointmentId?: string
}

export function AppointmentWeekView({
  selectedDate,
  appointments,
  onStatusChange,
  updatingAppointmentId,
}: AppointmentWeekViewProps) {
  const days = buildWeekDays(selectedDate)
  const today = new Date()

  return (
    <section
      aria-label="Agenda da semana"
      className="grid divide-y divide-border overflow-hidden rounded-lg border border-border bg-card xl:grid-cols-7 xl:divide-x xl:divide-y-0"
    >
      {days.map((day) => {
        const dayAppointments = appointmentsForDay(appointments, day)
        const isToday = isSameDay(day, today)

        return (
          <div key={day.toISOString()} className="flex min-h-40 flex-col xl:min-h-56">
            <header className={`border-b border-border px-4 py-3 ${isToday ? 'shadow-[inset_0_-3px_0_var(--status-primary)]' : ''}`}>
              <p className="flex items-center gap-2 text-sm font-semibold capitalize text-foreground">
                {formatCompactDate(day)}
                {isToday && (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold leading-none text-primary-foreground">
                    Hoje
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">{dayAppointments.length} consultas</p>
            </header>
            <div className="flex-1 space-y-3 p-3">
              {dayAppointments.map((appointment) => (
                <AppointmentCard
                  key={appointment.id}
                  appointment={appointment}
                  onStatusChange={onStatusChange}
                  isUpdating={updatingAppointmentId === appointment.id}
                />
              ))}
              {dayAppointments.length === 0 && (
                <p className="px-1 py-2 text-xs text-muted-foreground">Sem consultas</p>
              )}
            </div>
          </div>
        )
      })}
    </section>
  )
}
