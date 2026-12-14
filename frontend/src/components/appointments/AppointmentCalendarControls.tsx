import { CalendarPlus, ChevronLeft, ChevronRight, RefreshCw, Search } from 'lucide-react'
import type { AppointmentStatusFilter, CalendarMode } from './calendar-helpers'
import { appointmentStatuses, statusLabels } from './calendar-helpers'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

type AppointmentCalendarControlsProps = {
  mode: CalendarMode
  onModeChange: (mode: CalendarMode) => void
  statusFilter: AppointmentStatusFilter
  onStatusFilterChange: (status: AppointmentStatusFilter) => void
  searchQuery: string
  onSearchQueryChange: (query: string) => void
  onPrevious: () => void
  onToday: () => void
  onNext: () => void
  onRefresh: () => void
  onCreate: () => void
  isLoading: boolean
}

const segmentedButtonClass =
  'min-h-9 rounded-md px-3.5 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97]'

export function AppointmentCalendarControls({
  mode,
  onModeChange,
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchQueryChange,
  onPrevious,
  onToday,
  onNext,
  onRefresh,
  onCreate,
  isLoading,
}: AppointmentCalendarControlsProps) {
  return (
    <section aria-label="Controles da agenda" className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-lg border border-border bg-muted/50 p-0.5" role="group" aria-label="Modo de visualização">
            <button
              type="button"
              aria-pressed={mode === 'day'}
              onClick={() => onModeChange('day')}
              className={`${segmentedButtonClass} ${mode === 'day' ? 'bg-card font-semibold text-foreground ring-1 ring-border' : 'text-muted-foreground hover:text-foreground'}`}
            >
              Dia
            </button>
            <button
              type="button"
              aria-pressed={mode === 'week'}
              onClick={() => onModeChange('week')}
              className={`${segmentedButtonClass} ${mode === 'week' ? 'bg-card font-semibold text-foreground ring-1 ring-border' : 'text-muted-foreground hover:text-foreground'}`}
            >
              Semana
            </button>
          </div>
          <div className="flex items-center gap-1">
            <Button type="button" variant="outline" size="icon" className="h-10 w-10" onClick={onPrevious} title="Anterior" aria-label="Anterior">
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button type="button" variant="outline" className="h-10" onClick={onToday}>
              Hoje
            </Button>
            <Button type="button" variant="outline" size="icon" className="h-10 w-10" onClick={onNext} title="Próximo" aria-label="Próximo">
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" className="h-10" onClick={onRefresh} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Atualizar
          </Button>
          <Button type="button" className="h-10" onClick={onCreate}>
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            Nova consulta
          </Button>
        </div>
      </div>

      <div className="grid gap-3 border-t border-border pt-3 md:grid-cols-[minmax(0,1fr)_220px]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <label className="sr-only" htmlFor="appointment-search">
            Buscar por paciente, tutor ou motivo
          </label>
          <Input
            id="appointment-search"
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchQueryChange(event.target.value)}
            placeholder="Buscar por paciente, tutor ou motivo..."
            className="h-10 rounded-lg bg-background pl-9 shadow-none"
          />
        </div>
        <div>
          <label className="sr-only" htmlFor="appointment-status-filter">
            Filtrar por status
          </label>
          <select
            id="appointment-status-filter"
            value={statusFilter}
            onChange={(event) => onStatusFilterChange(event.target.value as AppointmentStatusFilter)}
            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium text-foreground transition-[border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            <option value="ALL">Todos os status</option>
            {appointmentStatuses.map((status) => (
              <option key={status} value={status}>
                {statusLabels[status]}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  )
}
