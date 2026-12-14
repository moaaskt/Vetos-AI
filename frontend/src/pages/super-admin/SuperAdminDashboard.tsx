import {
  Activity,
  ArrowUpRight,
  Building2,
  CalendarDays,
  DollarSign,
  RefreshCw,
  Users,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/card'
import { Skeleton } from '../../components/ui/skeleton'
import { Button } from '../../components/ui/button'
import { PageHeader } from '../../components/PageHeader'

type SuperAdminMetrics = {
  totalClinics: number
  totalAppointments: number
  mrr: number
  activeClinicsToday: number
}

const fallbackMetrics: SuperAdminMetrics = {
  totalClinics: 0,
  totalAppointments: 0,
  mrr: 0,
  activeClinicsToday: 0,
}

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const numberFormatter = new Intl.NumberFormat('pt-BR')

export function SuperAdminDashboard() {
  const [metrics, setMetrics] = useState<SuperAdminMetrics>(fallbackMetrics)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function loadMetrics() {
    setIsLoading(true)
    try {
      const response = await api.get<SuperAdminMetrics>('/dashboard/super-admin/metrics')
      setMetrics(response.data)
      setError('')
    } catch {
      setError('Não foi possível carregar as métricas globais. Verifique a conexão com o servidor.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let isMounted = true
    api
      .get<SuperAdminMetrics>('/dashboard/super-admin/metrics')
      .then((response) => {
        if (isMounted) {
          setMetrics(response.data)
          setError('')
        }
      })
      .catch(() => {
        if (isMounted) {
          setError('Não foi possível carregar as métricas globais. Verifique a conexão com o servidor.')
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false)
        }
      })
    return () => {
      isMounted = false
    }
  }, [])

  const cards = [
    {
      label: 'Clínicas registradas',
      description: 'Tenants na plataforma',
      value: numberFormatter.format(metrics.totalClinics),
      icon: Building2,
    },
    {
      label: 'Clínicas ativas hoje',
      description: 'Com atividade no dia',
      value: numberFormatter.format(metrics.activeClinicsToday),
      icon: Activity,
    },
    {
      label: 'Faturamento mensal (MRR)',
      description: 'Receita recorrente mensal',
      value: currencyFormatter.format(metrics.mrr),
      icon: DollarSign,
    },
    {
      label: 'Consultas totais',
      description: 'Agendamentos registrados',
      value: numberFormatter.format(metrics.totalAppointments),
      icon: CalendarDays,
    },
  ]

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Painel global do sistema"
        description="Clínicas, receita recorrente e volume de consultas da plataforma."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={loadMetrics}
              variant="outline"
              className="h-10 gap-2"
              disabled={isLoading}
              aria-busy={isLoading}
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Atualizar
            </Button>
            <Button onClick={() => navigate('/super-admin/clinics')} className="h-10 gap-2">
              <Users className="h-4 w-4" aria-hidden="true" />
              Gerenciar Clínicas
            </Button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-foreground"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-destructive" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <section
        aria-label="Métricas da plataforma"
        className="grid divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x"
      >
        {cards.map((card, index) => (
          <div
            key={card.label}
            className={`space-y-2 p-5 ${
              index % 2 === 1 ? 'sm:border-l sm:border-border xl:border-l-0' : ''
            } ${index >= 2 ? 'border-t border-border xl:border-t-0' : ''}`}
          >
            <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <card.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {card.label}
            </p>
            {isLoading ? (
              <Skeleton className="h-9 w-28 rounded-md bg-muted" />
            ) : (
              <p className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                {card.value}
              </p>
            )}
            <p className="text-xs text-muted-foreground">{card.description}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="flex flex-col lg:col-span-3">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="text-base font-semibold tracking-tight text-foreground">
              Operação da plataforma
            </CardTitle>
            <CardDescription className="text-xs">
              Volume registrado e atividade das clínicas.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 px-5 py-1">
            <dl className="divide-y divide-border">
              <div className="flex min-h-14 items-center justify-between gap-4 py-3.5">
                <dt className="text-sm text-muted-foreground">Consultas totais agendadas</dt>
                <dd className="text-sm font-semibold text-foreground tabular-nums">
                  {isLoading ? '—' : numberFormatter.format(metrics.totalAppointments)}
                </dd>
              </div>
              <div className="flex min-h-14 items-center justify-between gap-4 py-3.5">
                <dt className="text-sm text-muted-foreground">Clínicas com atividade hoje</dt>
                <dd className="text-sm font-semibold text-foreground tabular-nums">
                  {isLoading
                    ? '—'
                    : `${numberFormatter.format(metrics.activeClinicsToday)} de ${numberFormatter.format(metrics.totalClinics)}`}
                </dd>
              </div>
              <div className="flex min-h-14 items-center justify-between gap-4 py-3.5">
                <dt className="text-sm text-muted-foreground">Receita recorrente mensal</dt>
                <dd className="text-sm font-semibold text-foreground tabular-nums">
                  {isLoading ? '—' : currencyFormatter.format(metrics.mrr)}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card className="flex flex-col lg:col-span-2">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="text-base font-semibold tracking-tight text-foreground">
              Clínicas e instrumentação
            </CardTitle>
            <CardDescription className="text-xs">
              Gestão dos tenants e limites atuais do painel.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-4 p-5">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Métricas de infraestrutura, como CPU, latência e uptime, não são exibidas aqui porque
              ainda não há uma fonte instrumentada conectada a este painel.
            </p>
            <Link
              to="/super-admin/clinics"
              className="group mt-auto flex min-h-11 items-center justify-between gap-3 rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition-[border-color,background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-primary/40 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97]"
            >
              <span className="flex items-center gap-2">
                <Building2
                  className="h-4 w-4 text-muted-foreground transition-colors duration-150 group-hover:text-primary"
                  aria-hidden="true"
                />
                Gerenciar clínicas
              </span>
              <ArrowUpRight
                className="h-4 w-4 text-muted-foreground transition-colors duration-150 group-hover:text-primary"
                aria-hidden="true"
              />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
