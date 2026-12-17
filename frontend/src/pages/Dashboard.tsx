import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  PawPrint,
  Plus,
  Search,
  Syringe,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  api,
  type Appointment,
  type DashboardStats,
  type DashboardActivity,
} from '../lib/api'
import { vaccinesApi, type UpcomingVaccineReminder } from '../api/vaccines'
import { PetAvatar } from '../components/PetAvatar'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card'
import { Skeleton } from '../components/ui/skeleton'
import { Button } from '../components/ui/button'
import {
  dateKeyInTimezone,
  formatDateWithPreferences,
  formatTimeWithPreferences,
  getCachedDisplayPreferences,
  hourInTimezone,
  useDisplayPreferences,
  type DisplayPreferences,
} from '../lib/datePreferences'

/**
 * Painel reorganizado por hierarquia de uso (critique em 2026-12-15):
 * antes, totais históricos ocupavam o topo e a navegação aparecia três
 * vezes (sidebar, "ações rápidas" e "próximos passos"), sem responder à
 * pergunta de quem abre o sistema: "o que tem hoje e o que precisa de mim?".
 * Agora: saudação + resumo do dia, agenda de hoje como centro, pendências
 * acionáveis (vacinas e desfechos) ao lado, totais rebaixados a uma linha
 * e atividade recente compacta. Dados só de endpoints existentes:
 * /dashboard/stats, /dashboard/activity, /appointments e
 * /vaccines/reminders/upcoming.
 */

type LoadError = {
  kind: 'session' | 'server' | 'network'
  message: string
}

function describeError(error: unknown): LoadError {
  const status = (error as { response?: { status?: number } })?.response?.status
  if (status === 401 || status === 403) {
    return { kind: 'session', message: 'Sua sessão expirou. Entre novamente para ver o painel da clínica.' }
  }
  if (typeof status === 'number') {
    return { kind: 'server', message: 'O servidor não conseguiu carregar o painel agora.' }
  }
  return { kind: 'network', message: 'Sem conexão com o servidor para carregar o painel.' }
}

const easeOut = 'ease-[cubic-bezier(0.23,1,0.32,1)]'
const rowLinkClass = `transition-[background-color,transform] duration-150 ${easeOut} hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.99]`

function formatActivityTime(dateString: string): string {
  const date = new Date(dateString)
  const diffMs = Date.now() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)
  if (diffMins < 1) return 'Agora mesmo'
  if (diffMins < 60) return `Há ${diffMins} min`
  if (diffHours < 24) return `Há ${diffHours} hora${diffHours > 1 ? 's' : ''}`
  if (diffDays === 1) return 'Ontem'
  if (diffDays < 7) return `Há ${diffDays} dias`
  return formatDateWithPreferences(date, getCachedDisplayPreferences())
}

function getActivityDotClass(type: DashboardActivity['type'], isFirst: boolean): string {
  if (type === 'allergy') return 'bg-destructive'
  if (type === 'vaccine') return 'bg-amber-600'
  if (isFirst) return 'bg-primary'
  return 'bg-muted-foreground'
}

function appointmentDate(appointment: Appointment): Date {
  return new Date(appointment.scheduledAt || appointment.date || '')
}

/** Diferença em dias corridos entre duas chaves YYYY-MM-DD. */
function diffDayKeys(fromKey: string, toKey: string): number {
  const from = Date.parse(`${fromKey}T00:00:00Z`)
  const to = Date.parse(`${toKey}T00:00:00Z`)
  return Math.round((to - from) / 86400000)
}

function greeting(now: Date, preferences: DisplayPreferences): string {
  const hour = hourInTimezone(now, preferences)
  if (hour < 12) return 'Bom dia'
  if (hour < 18) return 'Boa tarde'
  return 'Boa noite'
}

function todayLabel(now: Date, preferences: DisplayPreferences): string {
  const label = new Intl.DateTimeFormat('pt-BR', {
    timeZone: preferences.timezone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now)
  return label.charAt(0).toUpperCase() + label.slice(1)
}

type PendingItem = {
  id: string
  to: string
  badgeClass: string
  badgeLabel: string
  title: string
  detail: string
}

export function Dashboard() {
  const { clinic, user } = useAuth()
  const preferences = useDisplayPreferences()
  const navigate = useNavigate()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [appointments, setAppointments] = useState<Appointment[] | null>(null)
  const [vaccines, setVaccines] = useState<UpcomingVaccineReminder[] | null>(null)
  const [activities, setActivities] = useState<DashboardActivity[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<LoadError | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  // "Agora" fixo por carregamento: saudação, agenda e pendências coerentes entre si.
  const [now] = useState(() => new Date())

  useEffect(() => {
    let isMounted = true
    async function load() {
      setIsLoading(true)
      const [statsResult, appointmentsResult, vaccinesResult, activityResult] =
        await Promise.allSettled([
          api.get<DashboardStats>('/dashboard/stats'),
          api.get<Appointment[]>('/appointments'),
          vaccinesApi.getUpcomingReminders({ window: 'ALL' }),
          api.get<DashboardActivity[]>('/dashboard/activity'),
        ])
      if (!isMounted) return

      // O erro principal é o da agenda/estatísticas; vacinas e atividade
      // degradam sozinhas (seção some) sem derrubar o painel inteiro.
      const primaryError =
        statsResult.status === 'rejected'
          ? statsResult.reason
          : appointmentsResult.status === 'rejected'
            ? appointmentsResult.reason
            : null
      setStats(statsResult.status === 'fulfilled' ? statsResult.value.data : null)
      setAppointments(
        appointmentsResult.status === 'fulfilled' ? appointmentsResult.value.data : null,
      )
      setVaccines(vaccinesResult.status === 'fulfilled' ? vaccinesResult.value : null)
      setActivities(activityResult.status === 'fulfilled' ? activityResult.value.data : [])
      setError(primaryError ? describeError(primaryError) : null)
      setIsLoading(false)
    }
    load()
    return () => {
      isMounted = false
    }
  }, [reloadKey])

  const derived = useMemo(() => {
    const todayKey = dateKeyInTimezone(now, preferences)
    const sorted = [...(appointments ?? [])].sort(
      (a, b) => appointmentDate(a).getTime() - appointmentDate(b).getTime(),
    )
    const today = sorted.filter(
      (appointment) => dateKeyInTimezone(appointmentDate(appointment), preferences) === todayKey,
    )
    const next = sorted.find(
      (appointment) =>
        appointment.status === 'SCHEDULED' && appointmentDate(appointment).getTime() >= now.getTime(),
    )
    const awaitingOutcome = today.filter(
      (appointment) =>
        appointment.status === 'SCHEDULED' && appointmentDate(appointment).getTime() < now.getTime(),
    )
    const completedToday = today.filter((appointment) => appointment.status === 'COMPLETED').length

    const vaccineItems = (vaccines ?? [])
      .map((vaccine) => ({
        vaccine,
        days: diffDayKeys(todayKey, dateKeyInTimezone(vaccine.targetDate, preferences)),
      }))
      .filter((item) => item.days <= 7)
      .sort((a, b) => a.days - b.days)
    const overdueVaccines = vaccineItems.filter((item) => item.days < 0)
    const dueSoonVaccines = vaccineItems.filter((item) => item.days >= 0)

    const pending: PendingItem[] = [
      ...awaitingOutcome.map((appointment) => ({
        id: `appt-${appointment.id}`,
        to: '/appointments',
        badgeClass: 'badge-warning',
        badgeLabel: 'Aguardando desfecho',
        title: `${appointment.pet?.name ?? 'Paciente'} · ${formatTimeWithPreferences(appointmentDate(appointment), preferences)}`,
        detail: appointment.reason || 'Consulta de hoje ainda sem conclusão registrada.',
      })),
      ...overdueVaccines.map(({ vaccine, days }) => ({
        id: `vac-${vaccine.id}`,
        to: '/vaccines',
        badgeClass: 'badge-danger',
        badgeLabel: days === -1 ? 'Venceu ontem' : `Vencida há ${-days} dias`,
        title: `${vaccine.name} · ${vaccine.pet.name}`,
        detail: `Tutor(a): ${vaccine.pet.client.name}`,
      })),
      ...dueSoonVaccines.map(({ vaccine, days }) => ({
        id: `vac-${vaccine.id}`,
        to: '/vaccines',
        badgeClass: 'badge-warning',
        badgeLabel: days === 0 ? 'Vence hoje' : days === 1 ? 'Vence amanhã' : `Vence em ${days} dias`,
        title: `${vaccine.name} · ${vaccine.pet.name}`,
        detail: `Tutor(a): ${vaccine.pet.client.name}`,
      })),
    ]

    const upcoming = sorted
      .filter(
        (appointment) =>
          appointment.status === 'SCHEDULED' &&
          dateKeyInTimezone(appointmentDate(appointment), preferences) > todayKey,
      )
      .slice(0, 5)

    // Indicadores do mês e gráfico da semana derivados da MESMA lista de
    // consultas já carregada (GET /appointments traz a clínica inteira,
    // sem paginação) — nenhum endpoint novo, nenhum número inventado.
    // Canceladas ficam fora das contagens de movimento.
    const monthKey = todayKey.slice(0, 7)
    const active = sorted.filter((appointment) => appointment.status !== 'CANCELLED')
    const monthAppointments = active.filter(
      (appointment) => dateKeyInTimezone(appointmentDate(appointment), preferences).startsWith(monthKey),
    ).length
    const last7Days = Array.from({ length: 7 }, (_, index) => {
      const dayDate = new Date(now.getTime() - (6 - index) * 86400000)
      const key = dateKeyInTimezone(dayDate, preferences)
      return {
        key,
        isToday: key === todayKey,
        label: new Intl.DateTimeFormat('pt-BR', {
          timeZone: preferences.timezone,
          weekday: 'short',
        }).format(dayDate),
        count: active.filter(
          (appointment) => dateKeyInTimezone(appointmentDate(appointment), preferences) === key,
        ).length,
      }
    })
    const last7Total = last7Days.reduce((sum, day) => sum + day.count, 0)
    const vaccinesNext30 = (vaccines ?? []).filter((vaccine) => {
      const days = diffDayKeys(todayKey, dateKeyInTimezone(vaccine.targetDate, preferences))
      return days >= 0 && days <= 30
    }).length

    return {
      today,
      next,
      upcoming,
      awaitingOutcome,
      completedToday,
      overdueVaccines,
      dueSoonVaccines,
      pending,
      todayKey,
      monthAppointments,
      last7Days,
      last7Total,
      vaccinesNext30,
    }
  }, [appointments, vaccines, preferences, now])

  const isNewClinic =
    !isLoading &&
    !error &&
    stats !== null &&
    stats.totalClients === 0 &&
    stats.totalPets === 0 &&
    stats.totalAppointments === 0

  const summaryParts: string[] = []
  if (!isLoading && !error && appointments !== null) {
    summaryParts.push(
      derived.today.length === 0
        ? 'nenhuma consulta hoje'
        : `${derived.today.length} consulta${derived.today.length > 1 ? 's' : ''} hoje` +
            (derived.completedToday > 0 ? `, ${derived.completedToday} concluída${derived.completedToday > 1 ? 's' : ''}` : ''),
    )
    if (derived.overdueVaccines.length > 0) {
      summaryParts.push(
        `${derived.overdueVaccines.length} vacina${derived.overdueVaccines.length > 1 ? 's vencidas' : ' vencida'}`,
      )
    }
    if (derived.awaitingOutcome.length > 0) {
      summaryParts.push(
        `${derived.awaitingOutcome.length} aguardando desfecho`,
      )
    }
  }
  const firstName = user?.name?.trim().split(/\s+/).find((part) => !/^(dr|dra)\.?$/i.test(part))

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-border pb-5 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {greeting(now, preferences)}{firstName ? `, ${firstName}` : ''}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {todayLabel(now, preferences)}
            {clinic?.name ? ` · ${clinic.name}` : ''}
            {summaryParts.length > 0 ? ` — ${summaryParts.join(' · ')}.` : '.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => navigate('/appointments')} className="h-10 gap-2">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova consulta
          </Button>
          <Button onClick={() => navigate('/pets')} variant="outline" className="h-10 gap-2">
            <PawPrint className="h-4 w-4" aria-hidden="true" />
            Novo paciente
          </Button>
          <Button onClick={() => navigate('/pets')} variant="ghost" className="h-10 gap-2">
            <Search className="h-4 w-4" aria-hidden="true" />
            Buscar
          </Button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-lg border alert-danger px-4 py-3 text-sm font-medium text-foreground"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
          <span className="min-w-0 flex-1">{error.message}</span>
          {error.kind === 'session' ? (
            <Button variant="outline" size="sm" onClick={() => navigate('/login')} className="shrink-0">
              Entrar novamente
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReloadKey((key) => key + 1)}
              className="shrink-0"
            >
              Tentar novamente
            </Button>
          )}
        </div>
      )}

      {!isNewClinic && (
        <section aria-label="Indicadores do mês" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {
              to: '/appointments',
              icon: CalendarDays,
              label: 'Consultas este mês',
              value: appointments === null || error ? null : derived.monthAppointments,
              detail:
                appointments === null || error
                  ? 'Agenda indisponível agora.'
                  : derived.today.length === 0
                    ? 'Nenhuma consulta hoje.'
                    : `${derived.today.length} hoje · ${derived.completedToday} concluída${derived.completedToday === 1 ? '' : 's'}`,
            },
            {
              to: '/pets',
              icon: PawPrint,
              label: 'Pacientes cadastrados',
              value: stats ? stats.totalPets : null,
              detail: 'Animais com ficha na clínica.',
            },
            {
              to: '/clients',
              icon: Users,
              label: 'Clientes cadastrados',
              value: stats ? stats.totalClients : null,
              detail: 'Tutores com cadastro ativo.',
            },
            {
              to: '/vaccines',
              icon: Syringe,
              label: 'Vacinas vencidas',
              value: vaccines === null ? null : derived.overdueVaccines.length,
              detail:
                vaccines === null
                  ? 'Pendências indisponíveis agora.'
                  : derived.overdueVaccines.length === 0
                    ? derived.dueSoonVaccines.length > 0
                      ? `${derived.dueSoonVaccines.length} vencendo em até 7 dias.`
                      : 'Nenhuma vencida no momento.'
                    : `${derived.vaccinesNext30} com dose nos próximos 30 dias.`,
            },
          ].map((tile) => (
            <Link
              key={tile.label}
              to={tile.to}
              className={`rounded-lg border border-border bg-card px-4 py-3.5 ${rowLinkClass}`}
            >
              <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <tile.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {tile.label}
              </span>
              {isLoading ? (
                <Skeleton className="mt-2 h-8 w-16 rounded bg-muted" aria-hidden="true" />
              ) : (
                <span className="mt-1 block text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                  {tile.value === null ? '—' : tile.value.toLocaleString('pt-BR')}
                </span>
              )}
              <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                {isLoading ? 'Carregando…' : tile.detail}
              </span>
            </Link>
          ))}
        </section>
      )}

      {isNewClinic ? (
        <Card>
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="text-base font-semibold tracking-tight text-foreground">
              Comece a usar a clínica em três passos
            </CardTitle>
            <CardDescription className="text-xs">
              Assim que houver movimento, este painel passa a mostrar a agenda do dia e as pendências.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-5 py-1">
            <ol className="divide-y divide-border">
              {[
                { to: '/clients', icon: Users, label: 'Cadastre o primeiro cliente', detail: 'O tutor que traz o animal para atendimento.' },
                { to: '/pets', icon: PawPrint, label: 'Cadastre o paciente', detail: 'Ficha e prontuário do animal, com foto se quiser.' },
                { to: '/appointments', icon: CalendarDays, label: 'Agende a primeira consulta', detail: 'Ela aparece aqui na agenda do dia, com horário e status.' },
              ].map((step, index) => (
                <li key={step.to}>
                  <Link to={step.to} className={`group flex min-h-16 items-center gap-4 rounded-md py-3.5 ${rowLinkClass}`}>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full badge-primary text-sm font-semibold tabular-nums">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-foreground">{step.label}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{step.detail}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors duration-150 group-hover:text-primary" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-5">
          <div className="min-w-0 space-y-6 lg:col-span-3">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <CardTitle className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
                  <CalendarDays className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  Agenda de hoje
                </CardTitle>
                <CardDescription className="mt-1 text-xs">
                  {isLoading
                    ? 'Carregando as consultas do dia…'
                    : error || appointments === null
                      ? 'Não foi possível carregar.'
                      : derived.today.length === 0
                        ? 'Nada agendado para hoje.'
                        : `${derived.today.length} consulta${derived.today.length > 1 ? 's' : ''} · ${derived.completedToday} concluída${derived.completedToday === 1 ? '' : 's'}`}
                </CardDescription>
              </div>
              <Link
                to="/appointments"
                className="shrink-0 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                Agenda completa
              </Link>
            </CardHeader>
            <CardContent className="px-2 py-1 sm:px-3">
              {isLoading ? (
                <div className="space-y-1 py-2" aria-hidden="true">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="flex items-center gap-4 px-2 py-3">
                      <Skeleton className="h-4 w-12 shrink-0 rounded bg-muted" />
                      <Skeleton className="h-11 w-11 shrink-0 rounded-lg bg-muted" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-1/2 rounded bg-muted" />
                        <Skeleton className="h-3 w-2/3 rounded bg-muted" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : error || appointments === null ? (
                <p className="px-3 py-8 text-sm text-muted-foreground">
                  A agenda de hoje não pôde ser carregada. Use “Tentar novamente” acima.
                </p>
              ) : derived.today.length === 0 ? (
                <div className="px-3 py-8">
                  <p className="text-sm font-semibold text-foreground">Nenhuma consulta hoje</p>
                  <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
                    {derived.next
                      ? `A próxima é ${formatDateWithPreferences(appointmentDate(derived.next), preferences)} às ${formatTimeWithPreferences(appointmentDate(derived.next), preferences)} — ${derived.next.pet?.name ?? 'paciente'}.`
                      : 'Aproveite para agendar os próximos atendimentos da clínica.'}
                  </p>
                  <Button onClick={() => navigate('/appointments')} className="mt-4 h-10 gap-2">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Agendar consulta
                  </Button>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {derived.today.map((appointment) => {
                    const when = appointmentDate(appointment)
                    const isNext = derived.next?.id === appointment.id
                    const isAwaiting =
                      appointment.status === 'SCHEDULED' && when.getTime() < now.getTime()
                    const minutesUntil = Math.round((when.getTime() - now.getTime()) / 60000)
                    const badge =
                      appointment.status === 'COMPLETED'
                        ? { className: 'badge-success', label: 'Concluída' }
                        : appointment.status === 'CANCELLED'
                          ? { className: 'badge-neutral', label: 'Cancelada' }
                          : isAwaiting
                            ? { className: 'badge-warning', label: 'Aguardando desfecho', shortLabel: 'Sem desfecho' }
                            : isNext
                              ? {
                                  className: 'badge-primary',
                                  shortLabel:
                                    minutesUntil <= 0
                                      ? 'Agora'
                                      : minutesUntil < 60
                                        ? `Em ${minutesUntil} min`
                                        : `Em ${Math.floor(minutesUntil / 60)}h${minutesUntil % 60 ? ` ${minutesUntil % 60}min` : ''}`,
                                  label:
                                    minutesUntil <= 0
                                      ? 'A seguir · agora'
                                      : minutesUntil < 60
                                        ? `A seguir · em ${minutesUntil} min`
                                        : `A seguir · em ${Math.floor(minutesUntil / 60)}h${minutesUntil % 60 ? ` ${minutesUntil % 60}min` : ''}`,
                                }
                              : { className: 'badge-primary', label: 'Agendada' }
                    const petName = appointment.pet?.name ?? 'Paciente'
                    return (
                      <li key={appointment.id}>
                        <Link
                          to={appointment.pet ? `/pets/${appointment.pet.id}` : '/appointments'}
                          className={`flex min-h-16 items-center gap-3 rounded-lg px-2 py-3 sm:gap-4 sm:px-3 ${rowLinkClass} ${appointment.status === 'CANCELLED' ? 'opacity-60' : ''}`}
                        >
                          <span className="w-11 shrink-0 text-sm sm:w-12 font-semibold tabular-nums text-foreground">
                            {formatTimeWithPreferences(when, preferences)}
                          </span>
                          <PetAvatar
                            petId={appointment.pet?.id ?? appointment.petId}
                            name={petName}
                            photoKey={appointment.pet?.photoKey}
                            hasPhoto={appointment.pet?.hasPhoto}
                            className="h-10 w-10 shrink-0 rounded-lg sm:h-11 sm:w-11"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-foreground">
                              {petName}
                              {appointment.client?.name ? (
                                <span className="hidden font-normal text-muted-foreground sm:inline"> · {appointment.client.name}</span>
                              ) : null}
                            </span>
                            <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                              {appointment.reason || 'Consulta geral'}
                            </span>
                          </span>
                          <span className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${badge.className}`}>
                            {'shortLabel' in badge && badge.shortLabel ? (
                              <>
                                <span className="sm:hidden">{badge.shortLabel}</span>
                                <span className="hidden sm:inline">{badge.label}</span>
                              </>
                            ) : (
                              badge.label
                            )}
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
                <BarChart3 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                Consultas nos últimos 7 dias
              </CardTitle>
              <CardDescription className="mt-1 text-xs">
                {isLoading
                  ? 'Carregando o movimento da semana…'
                  : error || appointments === null
                    ? 'Não foi possível carregar.'
                    : `${derived.last7Total} consulta${derived.last7Total === 1 ? '' : 's'} no período (sem canceladas).`}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-5 py-4">
              {isLoading ? (
                <div className="flex h-36 items-end gap-3" aria-hidden="true">
                  {[40, 65, 30, 80, 55, 70, 45].map((height, index) => (
                    <Skeleton key={index} className="flex-1 rounded-t bg-muted" style={{ height: `${height}%` }} />
                  ))}
                </div>
              ) : error || appointments === null ? (
                <p className="py-6 text-sm leading-relaxed text-muted-foreground">
                  O movimento da semana não pôde ser carregado agora.
                </p>
              ) : (
                <div
                  role="img"
                  aria-label={`Consultas por dia nos últimos 7 dias: ${derived.last7Days.map((day) => `${day.label} ${day.count}`).join(', ')}`}
                >
                  <div className="flex h-36 items-end gap-2 sm:gap-3">
                    {derived.last7Days.map((day) => {
                      const max = Math.max(1, ...derived.last7Days.map((d) => d.count))
                      const pct = day.count === 0 ? 0 : Math.max(8, Math.round((day.count / max) * 100))
                      return (
                        <div key={day.key} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                          <span className="text-xs font-semibold tabular-nums text-foreground">{day.count}</span>
                          <div className="flex h-24 w-full items-end justify-center">
                            <div
                              className={`w-full max-w-10 rounded-t ${day.isToday ? 'bg-primary' : day.count === 0 ? 'bg-muted' : 'bg-primary/50'}`}
                              style={{ height: day.count === 0 ? '4px' : `${pct}%` }}
                            />
                          </div>
                          <span
                            className={`text-xs ${day.isToday ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}
                          >
                            {day.label.replace('.', '')}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                    Contagem por dia da consulta agendada, a partir da agenda da clínica.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {!isLoading && !error && (
            <Card>
              <CardHeader className="border-b border-border pb-4">
                <CardTitle className="text-base font-semibold tracking-tight text-foreground">
                  Próximos dias
                </CardTitle>
                <CardDescription className="mt-1 text-xs">
                  Consultas já agendadas depois de hoje.
                </CardDescription>
              </CardHeader>
              <CardContent className="px-2 py-1 sm:px-3">
                {derived.upcoming.length === 0 ? (
                  <div className="px-3 py-6">
                    <p className="text-sm font-semibold text-foreground">Nada agendado para os próximos dias</p>
                    <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
                      Assim que uma consulta for agendada, ela aparece aqui com dia e horário.
                    </p>
                    <Button onClick={() => navigate('/appointments')} variant="outline" className="mt-4 h-10 gap-2">
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Agendar consulta
                    </Button>
                  </div>
                ) : (
                <ul className="divide-y divide-border">
                  {derived.upcoming.map((appointment) => {
                    const when = appointmentDate(appointment)
                    const days = diffDayKeys(derived.todayKey, dateKeyInTimezone(when, preferences))
                    const petName = appointment.pet?.name ?? 'Paciente'
                    return (
                      <li key={appointment.id}>
                        <Link
                          to={appointment.pet ? `/pets/${appointment.pet.id}` : '/appointments'}
                          className={`flex min-h-14 items-center gap-3 rounded-lg px-2 py-3 sm:gap-4 sm:px-3 ${rowLinkClass}`}
                        >
                          <span className="shrink-0 whitespace-nowrap text-sm font-medium tabular-nums text-muted-foreground">
                            {days === 1 ? 'Amanhã' : formatDateWithPreferences(when, preferences)}
                            {' · '}
                            {formatTimeWithPreferences(when, preferences)}
                          </span>
                          <PetAvatar
                            petId={appointment.pet?.id ?? appointment.petId}
                            name={petName}
                            photoKey={appointment.pet?.photoKey}
                            hasPhoto={appointment.pet?.hasPhoto}
                            className="h-10 w-10 shrink-0 rounded-lg"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-foreground">
                              {petName}
                              {appointment.client?.name ? (
                                <span className="hidden font-normal text-muted-foreground sm:inline"> · {appointment.client.name}</span>
                              ) : null}
                            </span>
                            <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                              {appointment.reason || 'Consulta geral'}
                            </span>
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
                )}
              </CardContent>
            </Card>
          )}
          </div>


          <div className="min-w-0 space-y-6 lg:col-span-2">
            <Card>
              <CardHeader className="border-b border-border pb-4">
                <CardTitle className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
                  <Syringe className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  Precisa de atenção
                  {!isLoading && derived.pending.length > 0 && (
                    <span className="inline-flex items-center rounded-full border badge-danger px-2 py-0.5 text-xs font-semibold tabular-nums">
                      {derived.pending.length}
                    </span>
                  )}
                </CardTitle>
                <CardDescription className="text-xs">
                  Vacinas vencidas ou vencendo e consultas sem desfecho.
                </CardDescription>
              </CardHeader>
              <CardContent className="px-2 py-1 sm:px-3">
                {isLoading ? (
                  <div className="space-y-3 px-2 py-3" aria-hidden="true">
                    {[1, 2, 3].map((n) => (
                      <Skeleton key={n} className="h-10 w-full rounded bg-muted" />
                    ))}
                  </div>
                ) : vaccines === null && derived.pending.length === 0 ? (
                  <p className="px-3 py-6 text-sm leading-relaxed text-muted-foreground">
                    As pendências não puderam ser carregadas agora.
                  </p>
                ) : derived.pending.length === 0 ? (
                  <div className="flex items-start gap-3 px-3 py-6">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">Tudo em dia</p>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        Nenhuma vacina vencida ou vencendo nos próximos 7 dias, e nenhuma consulta de hoje sem desfecho.
                      </p>
                    </div>
                  </div>
                ) : (
                  <ul className="divide-y divide-border">
                    {derived.pending.slice(0, 6).map((item) => (
                      <li key={item.id}>
                        <Link to={item.to} className={`flex min-h-14 items-center gap-3 rounded-lg px-2 py-3 sm:px-3 ${rowLinkClass}`}>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-foreground">{item.title}</span>
                            <span className="mt-0.5 block truncate text-xs text-muted-foreground">{item.detail}</span>
                          </span>
                          <span className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${item.badgeClass}`}>
                            {item.badgeLabel}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {!isLoading && derived.pending.length > 6 && (
                  <p className="px-3 py-3 text-xs text-muted-foreground">
                    E mais {derived.pending.length - 6} pendência{derived.pending.length - 6 > 1 ? 's' : ''} — veja em{' '}
                    <Link to="/vaccines" className="font-medium text-primary underline-offset-4 hover:underline">
                      Vacinas
                    </Link>
                    .
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b border-border pb-4">
                <CardTitle className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
                  <Clock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  Atividade recente
                </CardTitle>
              </CardHeader>
              <CardContent className="p-5">
                {isLoading ? (
                  <div className="relative ml-1.5 space-y-5 border-l border-border pl-6" aria-hidden="true">
                    {[1, 2, 3].map((n) => (
                      <Skeleton key={n} className="h-4 w-3/4 rounded bg-muted" />
                    ))}
                  </div>
                ) : activities.length === 0 ? (
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {error
                      ? 'Atividade indisponível agora.'
                      : 'Cadastros, consultas e prontuários aparecerão aqui conforme a equipe usar o sistema.'}
                  </p>
                ) : (
                  <ol className="relative ml-1.5 space-y-4 border-l border-border pl-6">
                    {activities.slice(0, 6).map((activity, index) => (
                      <li key={activity.id} className="relative">
                        <span
                          aria-hidden="true"
                          className={`absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-card ${getActivityDotClass(activity.type, index === 0)}`}
                        />
                        <p className="text-sm font-medium leading-relaxed text-foreground">{activity.text}</p>
                        <time className="text-xs text-muted-foreground tabular-nums">
                          {formatActivityTime(activity.date)}
                        </time>
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {!isNewClinic && (
        <section aria-label="Atalhos" className="border-t border-border pt-5">
          <h2 className="text-sm font-semibold tracking-tight text-foreground">Atalhos</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              { to: '/appointments', icon: CalendarDays, label: 'Agenda completa' },
              { to: '/vaccines', icon: Syringe, label: 'Vacinas e lembretes' },
              { to: '/pets', icon: PawPrint, label: 'Pacientes' },
              { to: '/clients', icon: Users, label: 'Clientes' },
              { to: '/analytics', icon: BarChart3, label: 'Relatórios' },
            ].map((shortcut) => (
              <Link
                key={shortcut.to}
                to={shortcut.to}
                className={`inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground ${rowLinkClass}`}
              >
                <shortcut.icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                {shortcut.label}
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              </Link>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {isLoading ? (
              <Skeleton className="h-3 w-64 rounded bg-muted" aria-hidden="true" />
            ) : (
              <>
                <span className="tabular-nums">
                  {stats ? stats.totalAppointments.toLocaleString('pt-BR') : '—'} consultas registradas no histórico da clínica.
                </span>{' '}
                Totais detalhados ficam em{' '}
                <Link to="/analytics" className="font-medium text-primary underline-offset-4 hover:underline">
                  Relatórios
                </Link>
                .
              </>
            )}
          </p>
        </section>
      )}
    </div>
  )
}
