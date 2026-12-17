import { User } from 'lucide-react'
import type { Appointment, AppointmentStatus } from '../../lib/api'
import { Button } from '../ui/button'
import { NoShowRiskBadge } from './NoShowRiskBadge'
import { PetAvatar } from '../PetAvatar'
import { appointmentDate, formatTime, statusLabels, statusStyles } from './calendar-helpers'

type AppointmentCardProps = {
  appointment: Appointment
  onStatusChange: (appointmentId: string, status: AppointmentStatus) => void
  isUpdating?: boolean
}

export function AppointmentCard({ appointment, onStatusChange, isUpdating }: AppointmentCardProps) {
  const tutorName = appointment.client?.name ?? appointment.pet?.client?.name ?? 'Tutor não informado'
  const tutorPhone = appointment.client?.whatsapp || appointment.client?.phone || appointment.pet?.client?.whatsapp || appointment.pet?.client?.phone

  return (
    <article className="rounded-lg border border-border bg-background p-4 transition-[border-color] duration-150 ease-out-strong hover:border-primary/40">
      <div className="flex items-start justify-between gap-3">
        <p className="text-base font-semibold leading-none text-foreground tabular-nums">
          {formatTime(appointmentDate(appointment))}
        </p>
        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none ${statusStyles[appointment.status]}`}>
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
          {statusLabels[appointment.status]}
        </span>
      </div>

      <div className="mt-3 min-w-0">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          {appointment.pet ? (
            <PetAvatar
              petId={appointment.pet.id}
              name={appointment.pet.name}
              photoKey={appointment.pet.photoKey}
              hasPhoto={appointment.pet.hasPhoto}
              className="h-7 w-7 rounded-md"
              textClassName="text-xs"
            />
          ) : null}
          <span className="truncate">{appointment.pet?.name ?? 'Paciente animal'}</span>
        </h3>
        <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {appointment.reason || 'Consulta clínica'}
        </p>
        <p className="mt-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{tutorName}</span>
        </p>
        {appointment.status === 'SCHEDULED' && (
          <div className="mt-2.5">
            <NoShowRiskBadge
              appointmentId={appointment.id}
              isFuture={true}
              clientName={tutorName}
              clientPhone={tutorPhone}
              petName={appointment.pet?.name}
              scheduledAt={appointment.scheduledAt || appointment.date}
            />
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5 border-t border-border pt-3" role="group" aria-label="Alterar status da consulta">
        {(['SCHEDULED', 'COMPLETED', 'CANCELLED'] as AppointmentStatus[]).map((status) => (
          <Button
            key={status}
            type="button"
            size="sm"
            variant={appointment.status === status ? 'secondary' : 'outline'}
            aria-pressed={appointment.status === status}
            disabled={isUpdating || appointment.status === status}
            onClick={() => onStatusChange(appointment.id, status)}
            className="h-8 flex-1 px-2 text-xs disabled:opacity-100"
          >
            {statusLabels[status]}
          </Button>
        ))}
      </div>
    </article>
  )
}
