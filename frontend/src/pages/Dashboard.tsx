import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  Clock,
  PawPrint,
  Plus,
  Syringe,
  Users,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api, type DashboardStats, type DashboardActivity } from '../lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card'
import { Skeleton } from '../components/ui/skeleton'
import { Button } from '../components/ui/button'
import {
  formatDateWithPreferences,
  getCachedDisplayPreferences,
  useDisplayPreferences,
} from '../lib/datePreferences'

type StatsError = {
  kind: 'session' | 'server' | 'network'
  message: string
}

function describeStatsError(error: unknown): StatsError {
  const status = (error as { response?: { status?: number } })?.response?.status

  if (status === 401 || status === 403) {
    return {
      kind: 'session',
      message: 'Sua sessão expirou. Entre novamente para ver os números da clínica.',
    }
  }

  if (typeof status === 'number') {
    return {
      kind: 'server',
      message: 'O servidor não conseguiu carregar as estatísticas agora.',
    }
  }

  return {
    kind: 'network',
    message: 'Sem conexão com o servidor para carregar as estatísticas.',
  }
}

const easeOut = 'ease-[cubic-bezier(0.23,1,0.32,1)]'

function formatActivityTime(dateString: string): string {
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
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

export function Dashboard() {
  const { clinic } = useAuth()
  // Re-renderiza as datas quando a preferência (fuso/formato) muda.
  useDisplayPreferences()
  const navigate = useNavigate()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<StatsError | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [activities, setActivities] = useState<DashboardActivity[]>([])
  const [isActivitiesLoading, setIsActivitiesLoading] = useState(true)

  useEffect(() => {
    let isMounted = true

    async function loadStats() {
      if (isMounted) {
        setIsLoading(true)
      }

      try {
        const response = await api.get<DashboardStats>('/dashboard/stats')

        if (isMounted) {
          setStats(response.data)
          setError(null)
        }
      } catch (loadError) {
        if (isMounted) {
          // Sem números inventados: em erro, os cartões mostram travessão.
          setStats(null)
          setError(describeStatsError(loadError))
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    async function loadActivities() {
      try {
        const response = await api.get<DashboardActivity[]>('/dashboard/activity')
        if (isMounted) {
          setActivities(response.data)
        }
      } catch {
        // Silently ignore or fallback
      } finally {
        if (isMounted) {
          setIsActivitiesLoading(false)
        }
      }
    }

    loadStats()
    loadActivities()

    return () => {
      isMounted = false
    }
  }, [reloadKey])

  const metrics = [
    {
      label: 'Clientes',
      description: 'Tutores cadastrados',
      value: stats?.totalClients,
      icon: Users,
    },
    {
      label: 'Pacientes',
      description: 'Animais cadastrados',
      value: stats?.totalPets,
      icon: PawPrint,
    },
    {
      label: 'Consultas',
      description: 'Agendamentos registrados',
      value: stats?.totalAppointments,
      icon: CalendarDays,
    },
  ]

  const quickActions = [
    { to: '/appointments', label: 'Consultas', description: 'Agenda da clínica', icon: CalendarDays },
    { to: '/pets', label: 'Pacientes', description: 'Prontuários e fichas', icon: PawPrint },
    { to: '/clients', label: 'Clientes', description: 'Tutores e contatos', icon: Users },
    { to: '/vaccines', label: 'Vacinas', description: 'Controle vacinal', icon: Syringe },
  ]

  const nextSteps = [
    {
      to: '/appointments',
      label: 'Revisar a agenda',
      description: 'Consultas e horários do dia a dia da clínica.',
    },
    {
      to: '/vaccines',
      label: 'Conferir vacinas',
      description: 'Doses aplicadas e próximos vencimentos dos pacientes.',
    },
    {
      to: '/pets',
      label: 'Abrir prontuários',
      description: 'Histórico clínico, alergias e evolução dos pacientes.',
    },
  ]

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-border pb-5 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {clinic?.name ?? 'Painel da clínica'}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Resumo da operação e atalhos para o atendimento do dia.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => navigate('/appointments')} className="h-10 gap-2">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova Consulta
          </Button>
          <Button
            onClick={() => navigate('/pets')}
            variant="outline"
            className="h-10 gap-2"
          >
            <PawPrint className="h-4 w-4" aria-hidden="true" />
            Cadastrar Paciente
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
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/login')}
              className="shrink-0"
            >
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

      <section
        aria-label="Resumo da clínica"
        className="grid divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        {metrics.map((metric) => (
          <div key={metric.label} className="space-y-2 p-5">
            <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <metric.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {metric.label}
            </p>
            {isLoading ? (
              <Skeleton className="h-9 w-24 rounded-md bg-muted" />
            ) : (
              <p className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                {metric.value === undefined ? '—' : metric.value.toLocaleString('pt-BR')}
              </p>
            )}
            <p className="text-xs text-muted-foreground">{metric.description}</p>
          </div>
        ))}
      </section>

      <nav aria-label="Ações rápidas" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {quickActions.map((action) => (
          <Link
            key={action.to}
            to={action.to}
            className={`group flex min-h-16 items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 transition-[border-color,background-color,transform] duration-150 ${easeOut} hover:border-primary/40 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97]`}
          >
            <span className="flex items-center gap-3">
              <action.icon
                className="h-5 w-5 shrink-0 text-muted-foreground transition-colors duration-150 group-hover:text-primary"
                aria-hidden="true"
              />
              <span>
                <span className="block text-sm font-semibold text-foreground">{action.label}</span>
                <span className="block text-xs text-muted-foreground">{action.description}</span>
              </span>
            </span>
            <ArrowUpRight
              className="h-4 w-4 shrink-0 text-muted-foreground transition-colors duration-150 group-hover:text-primary"
              aria-hidden="true"
            />
          </Link>
        ))}
      </nav>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="flex flex-col lg:col-span-3">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
              <Clock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Atividade recente
            </CardTitle>
            <CardDescription className="text-xs">
              Últimos registros da equipe na clínica.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 p-5">
            {isActivitiesLoading ? (
              <div className="relative ml-1.5 space-y-6 border-l border-border pl-6" aria-hidden="true">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="relative flex items-center justify-between gap-4">
                    <span className="absolute -left-[29px] top-1 h-2.5 w-2.5 rounded-full bg-secondary" />
                    <Skeleton className="h-4 w-3/4 rounded bg-muted" />
                    <Skeleton className="h-4 w-12 shrink-0 rounded bg-muted" />
                  </div>
                ))}
              </div>
            ) : activities.length === 0 ? (
              <div className="flex h-full flex-col items-start justify-center py-6">
                <p className="text-sm font-semibold text-foreground">Nenhuma atividade recente</p>
                <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
                  Cadastros de pacientes, tutores, consultas e prontuários aparecerão aqui conforme a
                  equipe usar o sistema.
                </p>
              </div>
            ) : (
              <ol className="relative ml-1.5 space-y-5 border-l border-border pl-6">
                {activities.map((activity, index) => (
                  <li key={activity.id} className="relative">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-card ${getActivityDotClass(activity.type, index === 0)}`}
                    />
                    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                      <p className="text-sm font-medium leading-relaxed text-foreground">
                        {activity.text}
                      </p>
                      <time className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {formatActivityTime(activity.date)}
                      </time>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card className="flex flex-col lg:col-span-2">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="text-base font-semibold tracking-tight text-foreground">
              Próximos passos
            </CardTitle>
            <CardDescription className="text-xs">
              Atalhos para as rotinas mais usadas da clínica.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 px-5 py-1">
            <ul className="divide-y divide-border">
              {nextSteps.map((step) => (
                <li key={step.to}>
                  <Link
                    to={step.to}
                    className={`group flex min-h-14 items-center justify-between gap-4 rounded-md py-3.5 transition-[transform] duration-150 ${easeOut} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97]`}
                  >
                    <span>
                      <span className="block text-sm font-semibold text-foreground transition-colors duration-150 group-hover:text-primary">
                        {step.label}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                        {step.description}
                      </span>
                    </span>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 text-muted-foreground transition-colors duration-150 group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
