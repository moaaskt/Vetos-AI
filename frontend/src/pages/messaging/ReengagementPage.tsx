import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  MessageSquare,
  PawPrint,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ReengagementPreviewModal } from '../../components/reengagement/ReengagementPreviewModal'
import { Button } from '../../components/ui/button'
import { Skeleton } from '../../components/ui/skeleton'
import { Toast, type ToastMessage } from '../../components/ui/toast'
import { aiApi, type ReengagementCandidate } from '../../lib/api'
import { formatDateWithPreferences, useDisplayPreferences } from '../../lib/datePreferences'

export function ReengagementPage() {
  const [candidates, setCandidates] = useState<ReengagementCandidate[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isTriggering, setIsTriggering] = useState(false)
  const [selectedCandidate, setSelectedCandidate] = useState<ReengagementCandidate | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [loadError, setLoadError] = useState('')
  const displayPreferences = useDisplayPreferences()

  async function loadCandidates() {
    setIsLoading(true)
    setLoadError('')
    try {
      const data = await aiApi.getReengagementCandidates()
      setCandidates(data)
    } catch (error) {
      console.error('[ReengagementPage] Erro ao carregar candidatos:', error)
      setLoadError('Assistente de IA temporariamente indisponível. Tente novamente em instantes.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadCandidates()
  }, [])

  async function handleTriggerBatch() {
    if (isTriggering) return

    const confirmRun = window.confirm(
      `Deseja iniciar o disparo em lote de mensagens de reengajamento para os tutores inativos elegíveis? As mensagens serão geradas pela IA e enfileiradas via BullMQ.`,
    )
    if (!confirmRun) return

    setIsTriggering(true)
    try {
      const result = await aiApi.triggerReengagementBatch()
      setToast({
        id: String(Date.now()),
        type: 'success',
        message: `Lote processado com sucesso! ${result.enqueuedCount} lembretes enfileirados no BullMQ (${result.skippedQuotaCount} ignorados por cota de envio).`,
      })
      // Recarrega candidatos após disparo
      await loadCandidates()
    } catch (error) {
      console.error('[ReengagementPage] Erro ao disparar lote de reengajamento:', error)
      setToast({
        id: String(Date.now()),
        type: 'error',
        message: 'Assistente de IA temporariamente indisponível. Tente novamente em instantes.',
      })
    } finally {
      setIsTriggering(false)
    }
  }

  // Filtragem e busca
  const filteredCandidates = useMemo(() => {
    if (!searchQuery.trim()) return candidates
    const query = searchQuery.toLowerCase()
    return candidates.filter(
      (c) =>
        c.clientName.toLowerCase().includes(query) ||
        c.petName.toLowerCase().includes(query) ||
        c.species.toLowerCase().includes(query),
    )
  }, [candidates, searchQuery])

  // Métricas
  const totalInactive = candidates.length
  const criticalInactive = candidates.filter((c) => c.daysInactive >= 180).length
  const moderateInactive = candidates.filter((c) => c.daysInactive >= 90 && c.daysInactive < 180).length

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {/* Header com breadcrumb */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 md:flex-row md:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
            <Link
              to="/settings/messaging"
              className="flex items-center gap-1 hover:text-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 rounded-sm"
            >
              <ArrowLeft className="h-3 w-3" aria-hidden="true" />
              Mensageria
            </Link>
            <span>/</span>
            <span className="text-foreground font-medium">Reengajamento por IA</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground">
              Painel de Reengajamento & Retenção
            </h1>
            <span className="rounded-full badge-primary px-2.5 py-0.5 text-xs font-medium">
              Groq LLaMA 3.1
            </span>
          </div>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Identifique tutores sem visitas há mais de 90 dias e recupere o engajamento com mensagens contextuais
            automáticas.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={loadCandidates}
            disabled={isLoading || isTriggering}
            className="h-10 gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Atualizar
          </Button>

          <Button
            type="button"
            onClick={handleTriggerBatch}
            disabled={isLoading || isTriggering || candidates.length === 0}
            className="h-10 gap-2"
          >
            {isTriggering ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                Disparando via BullMQ...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" aria-hidden="true" />
                Disparar Lembretes em Lote
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Cards de Métricas (KPIs no topo) */}
      <div className="grid divide-y divide-border rounded-lg border border-border bg-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <div className="space-y-2 p-5">
          <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Total Inativos (&gt;90 dias)</span>
          </p>
          <p className="flex items-baseline gap-2">
            <span className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">{totalInactive}</span>
            <span className="text-sm text-muted-foreground">tutores</span>
          </p>
          <p className="text-xs text-muted-foreground">Elegíveis para reengajamento</p>
        </div>

        <div className="space-y-2 p-5">
          <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Clock className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>Inatividade Moderada (90-180d)</span>
          </p>
          <p className="flex items-baseline gap-2">
            <span className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">{moderateInactive}</span>
            <span className="text-sm text-muted-foreground">tutores</span>
          </p>
          <p className="text-xs text-muted-foreground">Ideal para lembrete de rotina</p>
        </div>

        <div className="space-y-2 p-5">
          <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <AlertCircle className="h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
            <span>Inatividade Crítica (&gt;180d)</span>
          </p>
          <p className="flex items-baseline gap-2">
            <span className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">{criticalInactive}</span>
            <span className="text-sm text-muted-foreground">tutores</span>
          </p>
          <p className="text-xs text-muted-foreground">Risco elevado de churn</p>
        </div>

        <div className="space-y-2 p-5">
          <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>Disparo Automatizado</span>
          </p>
          <p className="flex items-baseline gap-2">
            <span className="text-3xl font-semibold tracking-tight text-foreground">Semanal</span>
          </p>
          <p className="text-xs text-muted-foreground">Cron semanal · fila BullMQ ativa com cota SaaS</p>
        </div>
      </div>

      {/* Barra de Filtro / Busca */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            aria-label="Buscar tutor ou paciente"
            placeholder="Buscar tutor ou paciente..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30"
          />
        </div>

        <div className="text-xs text-muted-foreground self-center">
          Exibindo <strong className="font-semibold text-foreground tabular-nums">{filteredCandidates.length}</strong> de <strong className="font-semibold text-foreground tabular-nums">{candidates.length}</strong> tutores
        </div>
      </div>

      {/* Tabela de Clientes Inativos */}
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {isLoading ? (
          <div className="p-6 space-y-4">
            <Skeleton className="h-10 w-full rounded-lg bg-muted" />
            <Skeleton className="h-12 w-full rounded-lg bg-muted" />
            <Skeleton className="h-12 w-full rounded-lg bg-muted" />
            <Skeleton className="h-12 w-full rounded-lg bg-muted" />
          </div>
        ) : loadError ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 px-6 py-8 text-sm font-medium text-foreground">
            <span>{loadError}</span>
            <Button type="button" variant="outline" size="sm" onClick={loadCandidates}>
              Tentar novamente
            </Button>
          </div>
        ) : filteredCandidates.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full icon-primary">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-foreground">Nenhum cliente inativo encontrado</h3>
            <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">
              {searchQuery
                ? 'Nenhum resultado corresponde à sua pesquisa.'
                : 'Excelente! Todos os seus clientes visitaram a clínica nos últimos 90 dias.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-border text-xs font-medium text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Nome do Tutor</th>
                  <th scope="col" className="px-5 py-3 font-medium">Pet(s)</th>
                  <th scope="col" className="px-5 py-3 font-medium">Última Visita</th>
                  <th scope="col" className="px-5 py-3 font-medium">Tempo Inativo</th>
                  <th scope="col" className="px-5 py-3 font-medium text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredCandidates.map((candidate) => {
                  const isCritical = candidate.daysInactive >= 180
                  const lastVisitFormatted = formatDateWithPreferences(candidate.lastVisitDate, displayPreferences)

                  return (
                    <tr
                      key={candidate.clientId}
                      className="group transition-colors duration-150 hover:bg-accent/40"
                    >
                      {/* Tutor */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full icon-primary text-xs font-semibold" aria-hidden="true">
                            {candidate.clientName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="block font-semibold text-foreground transition-colors duration-150 group-hover:text-primary">
                              {candidate.clientName}
                            </span>
                            {(candidate.whatsapp || candidate.phone) && (
                              <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                                <MessageSquare className="h-3 w-3 text-primary" aria-hidden="true" />
                                {candidate.whatsapp || candidate.phone}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Pet */}
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-1.5 rounded-full badge-neutral px-2.5 py-1 text-xs font-medium">
                          <PawPrint className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                          {candidate.petName}
                          <span className="text-muted-foreground">
                            ({candidate.species}{candidate.breed ? ` • ${candidate.breed}` : ''})
                          </span>
                        </span>
                      </td>

                      {/* Última Visita */}
                      <td className="px-5 py-4 text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                          <span className="tabular-nums">{lastVisitFormatted}</span>
                        </div>
                      </td>

                      {/* Dias Inativo */}
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium tabular-nums ${
                            isCritical
                              ? 'badge-danger'
                              : 'badge-warning'
                          }`}
                        >
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {candidate.daysInactive} dias
                        </span>
                      </td>

                      {/* Botão de Ação */}
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedCandidate(candidate)}
                          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-3 text-xs font-semibold text-foreground hover:bg-accent transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50 hover:border-primary/40 hover:text-primary"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Simular Mensagem</span>
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Simulação com interpolação LGPD local */}
      {selectedCandidate && (
        <ReengagementPreviewModal
          candidate={selectedCandidate}
          onClose={() => setSelectedCandidate(null)}
        />
      )}
    </div>
  )
}
