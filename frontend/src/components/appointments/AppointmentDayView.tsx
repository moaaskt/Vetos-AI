import { CalendarDays } from 'lucide-react'
import type { Appointment, AppointmentStatus } from '../../lib/api'
import { AppointmentCard } from './AppointmentCard'
import { appointmentDate, appointmentsForDay, buildTimeSlots, formatDayLabel } from './calendar-helpers'

type AppointmentDayViewProps = {
  selectedDate: Date
  appointments: Appointment[]
  onStatusChange: (appointmentId: string, status: AppointmentStatus) => void
  updatingAppointmentId?: string
}

export function AppointmentDayView({
  selectedDate,
  appointments,
  onStatusChange,
  updatingAppointmentId,
}: AppointmentDayViewProps) {
  const dayAppointments = appointmentsForDay(appointments, selectedDate)

  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <header className="flex flex-col gap-1 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold capitalize tracking-tight text-foreground">{formatDayLabel(selectedDate)}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Agenda operacional por horário</p>
        </div>
        <span className="inline-flex w-fit items-center rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary tabular-nums">
          {dayAppointments.length} consultas
        </span>
      </header>

      <div className="hidden divide-y divide-border md:block">
        {buildTimeSlots().map((hour) => {
          const appointmentsInSlot = dayAppointments.filter((appointment) => appointmentDate(appointment).getHours() === hour)

          return (
            <div key={hour} className={`grid grid-cols-[76px_minmax(0,1fr)] ${appointmentsInSlot.length > 0 ? 'min-h-28' : 'min-h-14'}`}>
              <div className="border-r border-border bg-muted/30 px-4 py-3.5 text-sm font-semibold text-muted-foreground tabular-nums">
                {String(hour).padStart(2, '0')}:00
              </div>
              <div className="grid content-start gap-3 p-3 lg:grid-cols-2">
                {appointmentsInSlot.length > 0 ? (
                  appointmentsInSlot.map((appointment) => (
                    <AppointmentCard
                      key={appointment.id}
                      appointment={appointment}
                      onStatusChange={onStatusChange}
                      isUpdating={updatingAppointmentId === appointment.id}
                    />
                  ))
                ) : (
                  <span className="flex items-center px-1 text-xs text-muted-foreground">Horário livre</span>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="space-y-3 p-4 md:hidden">
        {dayAppointments.map((appointment) => (
          <AppointmentCard
            key={appointment.id}
            appointment={appointment}
            onStatusChange={onStatusChange}
            isUpdating={updatingAppointmentId === appointment.id}
          />
        ))}
        {dayAppointments.length === 0 && <EmptyCalendarMessage />}
      </div>
    </section>
  )
}

function EmptyCalendarMessage() {
  return (
    <div className="flex flex-col items-start gap-1.5 px-1 py-6">
      <CalendarDays className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
      <p className="text-sm font-semibold text-foreground">Nenhuma consulta neste dia</p>
      <p className="text-sm leading-relaxed text-muted-foreground">Use Nova consulta para preencher este horário.</p>
    </div>
  )
}
