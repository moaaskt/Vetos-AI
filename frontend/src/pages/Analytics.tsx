import { RefreshCw, AlertCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, type AnalyticsOverview, type AnalyticsTrends } from '../lib/api'
import { Button } from '../components/ui/button'
import { Skeleton } from '../components/ui/skeleton'
import { PageHeader } from '../components/PageHeader'
import { OverviewTab } from '../components/analytics/OverviewTab'
import { TrendsTab } from '../components/analytics/TrendsTab'
import { AlertsActionsTab } from '../components/analytics/AlertsActionsTab'

const tabs = [
  { id: 'overview', label: 'Visão Geral' },
  { id: 'trends', label: 'Tendências (30 dias)' },
  { id: 'alerts', label: 'Alertas & Ações' },
] as const

export function Analytics() {
  const [overviewData, setOverviewData] = useState<AnalyticsOverview | null>(null)
  const [trendsData, setTrendsData] = useState<AnalyticsTrends | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState<'overview' | 'trends' | 'alerts'>('overview')

  async function loadAnalytics() {
    setIsLoading(true)
    setError('')
    try {
      const [overviewRes, trendsRes] = await Promise.all([
        api.get<AnalyticsOverview>('/analytics/overview'),
        api.get<AnalyticsTrends>('/analytics/trends')
      ])
      setOverviewData(overviewRes.data)
      setTrendsData(trendsRes.data)
    } catch {
      setError('Não foi possível carregar os relatórios e tendências da clínica.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadAnalytics()
  }, [])

  if (isLoading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="flex items-center justify-between border-b border-border pb-5">
          <div className="space-y-2">
            <Skeleton className="h-8 w-48 rounded-md bg-muted" />
            <Skeleton className="h-4 w-72 rounded-md bg-muted" />
          </div>
          <Skeleton className="h-10 w-32 rounded-lg bg-muted" />
        </div>
        <div className="flex gap-2 border-b border-border pb-px">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-10 w-32 rounded-t-md bg-muted" />
          ))}
        </div>
        <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="space-y-3 bg-card p-5">
              <Skeleton className="h-4 w-28 rounded-md bg-muted" />
              <Skeleton className="h-9 w-20 rounded-md bg-muted" />
              <Skeleton className="h-3 w-24 rounded-md bg-muted" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (error || !overviewData || !trendsData) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Relatórios Operacionais"
          description="Indicadores gerenciais atualizados em tempo real com base no histórico da clínica."
        />
        <div
          role="alert"
          className="flex items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-foreground"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
          <span>{error || 'Ocorreu um erro ao buscar dados analíticos.'}</span>
        </div>
        <Button onClick={loadAnalytics} variant="outline" className="h-10">
          Tentar novamente
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relatórios Operacionais"
        description="Indicadores gerenciais atualizados em tempo real com base no histórico da clínica."
        action={
          <Button onClick={loadAnalytics} variant="outline" className="h-10 gap-2">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Atualizar Dados
          </Button>
        }
      />

      <div role="tablist" aria-label="Relatórios" className="flex gap-1 overflow-x-auto border-b border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm transition-[color,border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 ${
              activeTab === tab.id
                ? 'border-primary font-semibold text-primary'
                : 'border-transparent font-medium text-muted-foreground hover:border-muted-foreground/40 hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div>
        {activeTab === 'overview' && <OverviewTab data={overviewData} />}
        {activeTab === 'trends' && <TrendsTab trends={trendsData} />}
        {activeTab === 'alerts' && <AlertsActionsTab trends={trendsData} />}
      </div>
    </div>
  )
}
