import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card'
import { Button } from '../ui/button'
import { ShieldAlert, Users, Phone, Mail, Calendar, MessageSquare, AlertTriangle } from 'lucide-react'
import type { AnalyticsTrends } from '../../lib/api'

interface AlertsActionsTabProps {
  trends: AnalyticsTrends
}

export function AlertsActionsTab({ trends }: AlertsActionsTabProps) {
  const getDaysRemaining = (nextDoseDateStr: string | null | undefined) => {
    if (!nextDoseDateStr) return null
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const nextDose = new Date(nextDoseDateStr)
    nextDose.setHours(0, 0, 0, 0)
    
    const diffTime = nextDose.getTime() - today.getTime()
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  }

  const getInactiveDays = (lastActiveDateStr: string) => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const lastActive = new Date(lastActiveDateStr)
    lastActive.setHours(0, 0, 0, 0)
    
    const diffTime = today.getTime() - lastActive.getTime()
    return Math.floor(diffTime / (1000 * 60 * 60 * 24))
  }

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr)
      return date.toLocaleDateString('pt-BR')
    } catch {
      return dateStr
    }
  }

  const renderVaccineBadge = (days: number | null) => {
    if (days === null) return null
    if (days === 0) return <span className="inline-flex items-center rounded-full bg-destructive px-2.5 py-0.5 text-[11px] font-semibold text-destructive-foreground">Vence Hoje</span>
    if (days === 1) return <span className="inline-flex items-center rounded-full bg-amber-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">Amanhã</span>
    return <span className="inline-flex items-center rounded-full border border-amber-600/40 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">Em {days} dias</span>
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upcoming Vaccines */}
        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
              <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              Vacinas a Vencer (Próximos 7 Dias)
            </CardTitle>
            <CardDescription className="text-xs">
              Pacientes com vacinas agendadas para expirar nos próximos dias. Contate os tutores.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {trends.upcomingVaccinesList.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-muted-foreground">
                Nenhuma vacina agendada para expirar nos próximos 7 dias.
              </div>
            ) : (
              <div className="max-h-[450px] divide-y divide-border overflow-y-auto">
                {trends.upcomingVaccinesList.map((vac) => {
                  const days = getDaysRemaining(vac.nextDoseDate)
                  return (
                    <div key={vac.id} className="flex flex-col justify-between gap-3 p-4 text-sm transition-colors duration-150 hover:bg-accent/40 sm:flex-row sm:items-center">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{vac.pet?.name}</span>
                          <span className="rounded-md bg-secondary px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
                            {vac.name}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground space-y-0.5">
                          <p className="flex items-center gap-1.5">
                            <span className="font-medium">Tutor:</span> {vac.pet?.client?.name}
                          </p>
                          {(vac.pet?.client?.phone || vac.pet?.client?.email) && (
                            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground tabular-nums">
                              {vac.pet.client.phone && (
                                <span className="flex items-center gap-1">
                                  <Phone className="h-3 w-3" /> {vac.pet.client.phone}
                                </span>
                              )}
                              {vac.pet.client.email && (
                                <span className="flex items-center gap-1">
                                  <Mail className="h-3 w-3" /> {vac.pet.client.email}
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto mt-2 sm:mt-0">
                        {renderVaccineBadge(days)}
                        <Button 
                          size="sm" 
                          variant="outline" 
                          disabled 
                          className="h-8 w-full text-xs font-medium sm:w-auto"
                          title="Lembretes automáticos em desenvolvimento (Fase 14)"
                        >
                          Lembrar
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Inactive Clients */}
        <Card className="border-border bg-card">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
              <Users className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Clientes Inativos (Sem consultas há 90+ dias)
            </CardTitle>
            <CardDescription className="text-xs">
              Clientes ausentes com maior urgência de contato para reengajamento.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {trends.inactiveClientsList.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-muted-foreground">
                Nenhum cliente inativo há mais de 90 dias.
              </div>
            ) : (
              <div className="max-h-[450px] divide-y divide-border overflow-y-auto">
                {trends.inactiveClientsList.map((client) => {
                  const days = getInactiveDays(client.lastActiveDate)
                  return (
                    <div key={client.id} className="flex flex-col justify-between gap-3 p-4 text-sm transition-colors duration-150 hover:bg-accent/40 sm:flex-row sm:items-center">
                      <div className="space-y-1">
                        <span className="font-semibold text-foreground">{client.name}</span>
                        <div className="text-xs text-muted-foreground space-y-0.5">
                          <p className="flex items-center gap-1.5">
                            <span className="font-medium">Atividade:</span>{' '}
                            {client.hasAppointments ? (
                              <span className="flex items-center gap-1">
                                <Calendar className="h-3 w-3 text-muted-foreground" />
                                Última consulta em {formatDate(client.lastActiveDate)}
                              </span>
                            ) : (
                              <span className="flex items-center gap-1">
                                <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                                Nunca consultou (cadastrado em {formatDate(client.lastActiveDate)})
                              </span>
                            )}
                          </p>
                          {(client.phone || client.email) && (
                            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground tabular-nums">
                              {client.phone && (
                                <span className="flex items-center gap-1">
                                  <Phone className="h-3 w-3" /> {client.phone}
                                </span>
                              )}
                              {client.email && (
                                <span className="flex items-center gap-1">
                                  <Mail className="h-3 w-3" /> {client.email}
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto mt-2 sm:mt-0">
                        <span className="inline-flex items-center rounded-full bg-destructive/10 px-2.5 py-0.5 text-[11px] font-semibold text-destructive tabular-nums">
                          {days} dias sem atividade
                        </span>
                        <Button 
                          size="sm" 
                          variant="outline" 
                          disabled 
                          className="h-8 w-full text-xs font-medium sm:w-auto"
                          title="Lembretes automáticos em desenvolvimento (Fase 14)"
                        >
                          <MessageSquare className="h-3.5 w-3.5 mr-1" /> Reativar
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
