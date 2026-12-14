import { AlertTriangle, CheckCircle, Info, Loader2, MessageSquare, ShieldAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { aiApi, type NoShowRiskEvaluation } from '../../lib/api'

interface CacheEntry {
  data: NoShowRiskEvaluation
  timestamp: number
}

// Cache em memória de 5 minutos (300.000 ms) para evitar requisições redundantes
const riskCache = new Map<string, CacheEntry>()
const inFlightRequests = new Map<string, Promise<NoShowRiskEvaluation>>()
const STALE_TIME = 5 * 60 * 1000

interface NoShowRiskBadgeProps {
  appointmentId: string
  isFuture?: boolean
  clientName?: string
  clientPhone?: string | null
  petName?: string
  scheduledAt?: string
}

export function NoShowRiskBadge({
  appointmentId,
  isFuture = true,
  clientName,
  clientPhone,
  petName,
  scheduledAt,
}: NoShowRiskBadgeProps) {
  const [risk, setRisk] = useState<NoShowRiskEvaluation | null>(null)
  const [loading, setLoading] = useState(false)
  const [showTooltip, setShowTooltip] = useState(false)
  const tooltipRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Apenas avalia consultas futuras
    if (!isFuture || !appointmentId) return

    const cached = riskCache.get(appointmentId)
    if (cached && Date.now() - cached.timestamp < STALE_TIME) {
      setRisk(cached.data)
      return
    }

    let isMounted = true
    setLoading(true)

    // Deduplicação de chamadas concorrentes
    let fetchPromise = inFlightRequests.get(appointmentId)
    if (!fetchPromise) {
      fetchPromise = aiApi.getNoShowRisk(appointmentId)
      inFlightRequests.set(appointmentId, fetchPromise)
    }

    fetchPromise
      .then((data) => {
        riskCache.set(appointmentId, { data, timestamp: Date.now() })
        if (isMounted) {
          setRisk(data)
        }
      })
      .catch((err) => {
        // Silencioso para não quebrar a listagem de agendamentos
        console.warn(`[NoShowRiskBadge] Não foi possível carregar score do agendamento ${appointmentId}:`, err)
      })
      .finally(() => {
        inFlightRequests.delete(appointmentId)
        if (isMounted) {
          setLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [appointmentId, isFuture])

  // Se não for futuro ou não tiver dados e não estiver carregando, não exibe
  if (!isFuture || (!risk && !loading)) {
    return null
  }

  if (loading && !risk) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] font-medium leading-none text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
        IA Risco...
      </span>
    )
  }

  if (!risk) return null

  function handleSendWhatsApp(e: React.MouseEvent) {
    e.stopPropagation()
    const rawPhone = clientPhone?.replace(/\D/g, '') || ''
    if (!rawPhone) {
      alert('Tutor não possui telefone ou WhatsApp cadastrado no sistema.')
      return
    }

    const fullPhone = rawPhone.length <= 11 ? `55${rawPhone}` : rawPhone
    const dateFormatted = scheduledAt
      ? new Date(scheduledAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
      : 'sua consulta'

    const message = `Olá ${clientName || 'Tutor'}! Passando para confirmar a consulta de ${petName || 'seu pet'} agendada para ${dateFormatted} na VetOS AI. Por gentileza, confirme se comparecerá respondendo SIM ou NÃO. Muito obrigado!`

    const whatsappUrl = `https://wa.me/${fullPhone}?text=${encodeURIComponent(message)}`
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer')
  }

  // Estilos semafóricos
  const levelConfig = {
    LOW: {
      label: 'Baixo Risco',
      colorBadge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
      dot: 'bg-emerald-500',
      icon: CheckCircle,
    },
    MEDIUM: {
      label: 'Risco Médio',
      colorBadge: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25',
      dot: 'bg-amber-500',
      icon: AlertTriangle,
    },
    HIGH: {
      label: 'Alto Risco',
      colorBadge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40 font-semibold',
      dot: 'bg-rose-500',
      icon: ShieldAlert,
    },
  }[risk.level]

  const Icon = levelConfig.icon

  return (
    <div
      className="relative inline-flex flex-wrap items-center gap-1.5"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
      ref={tooltipRef}
    >
      <button
        type="button"
        aria-label={`${levelConfig.label} de ausência, score de ${risk.score}%`}
        onFocus={() => setShowTooltip(true)}
        onBlur={() => setShowTooltip(false)}
        className={`inline-flex min-h-7 cursor-help items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium leading-none transition-[background-color,border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 ${levelConfig.colorBadge}`}
      >
        <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${levelConfig.dot}`} />
        <span>{levelConfig.label}</span>
        <span className="tabular-nums opacity-80">({risk.score}%)</span>
      </button>

      {/* Botão de Atalho "Enviar Lembrete WhatsApp" - exclusivo para HIGH */}
      {risk.level === 'HIGH' && (
        <button
          type="button"
          onClick={handleSendWhatsApp}
          title="Tutor com alto risco de ausência. Enviar lembrete direto via WhatsApp."
          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-emerald-600/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 transition-[background-color,color,transform] duration-150 ease-out-strong hover:bg-emerald-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] dark:text-emerald-300"
        >
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Lembrete WhatsApp</span>
        </button>
      )}

      {/* Tooltip Explicativo com detalhes e recomendação */}
      {showTooltip && (
        <div className="pointer-events-none absolute left-0 top-full z-50 mt-1.5 w-72 rounded-lg border border-border bg-popover p-3.5 text-xs text-popover-foreground shadow-sm animate-in fade-in-0 duration-150">
          <div className="mb-2 flex items-center gap-2 border-b border-border pb-2 font-semibold text-foreground">
            <Icon className="h-3.5 w-3.5 text-primary" />
            <span>Preditor de No-Show (IA)</span>
          </div>

          <div className="space-y-1 text-muted-foreground">
            <div className="flex justify-between items-center">
              <span>Score de Ausência:</span>
              <strong className="text-foreground tabular-nums">{risk.score}%</strong>
            </div>
            <div className="flex justify-between items-center">
              <span>Taxa Histórica:</span>
              <strong className="text-foreground tabular-nums">{risk.stats.absenceRatePercentage}%</strong>
            </div>
            <div className="flex justify-between items-center">
              <span>Faltas anteriores:</span>
              <span className="text-foreground">
                {risk.stats.noShowCount} de {risk.stats.totalPastAppointments} consultas
              </span>
            </div>
          </div>

          <div className="mt-2 border-t border-border pt-2">
            <p className="text-[11px] leading-relaxed text-foreground font-medium flex items-start gap-1">
              <Info className="h-3 w-3 text-primary shrink-0 mt-0.5" />
              <span>{risk.recommendation}</span>
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
