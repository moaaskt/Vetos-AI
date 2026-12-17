import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card'
import { MiniBarChart } from './MiniBarChart'
import { NotificationTrendChart } from './NotificationTrendChart'
import { ChannelDistribution } from './ChannelDistribution'
import { TrendingUp, Activity, MessageSquare } from 'lucide-react'
import type { AnalyticsTrends } from '../../lib/api'

interface TrendsTabProps {
  trends: AnalyticsTrends
}

export function TrendsTab({ trends }: TrendsTabProps) {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
              <TrendingUp className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Fluxo de Consultas (Últimos 30 Dias)
            </CardTitle>
            <CardDescription className="text-xs">
              Histórico diário de consultas agendadas e realizadas na clínica
            </CardDescription>
          </CardHeader>
          <CardContent className="p-5">
            <MiniBarChart data={trends.appointmentsTrend} />
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
              <Activity className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Notificações Diárias (Últimos 30 Dias)
            </CardTitle>
            <CardDescription className="text-xs">
              Lembretes e envios diários divididos por sucesso e falha
            </CardDescription>
          </CardHeader>
          <CardContent className="p-5">
            <NotificationTrendChart data={trends.notificationsTrend} />
          </CardContent>
        </Card>
      </div>

      <Card className="max-w-2xl border-border bg-card">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
            <MessageSquare className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            Canais de Comunicação (Últimos 30 Dias)
          </CardTitle>
          <CardDescription className="text-xs">
            Volume de entregas comparativo entre E-mail e WhatsApp no período
          </CardDescription>
        </CardHeader>
        <CardContent className="p-5">
          <ChannelDistribution data={trends.notificationsByChannel} />
        </CardContent>
      </Card>
    </div>
  )
}
