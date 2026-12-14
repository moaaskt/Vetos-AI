import { Check, Copy, MessageSquare, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import type { ReengagementCandidate } from '../../lib/api'

interface ReengagementPreviewModalProps {
  candidate: ReengagementCandidate
  onClose: () => void
}

const TEMPLATE_PRESETS = [
  {
    id: 'preventive',
    label: 'Check-up Preventivo',
    template:
      'Olá {{clientName}}! 🐾 Notamos que já faz {{daysInactive}} dias que o(a) {{petName}} não passa para um check-up preventivo na VetOS. A prevenção contínua é o maior gesto de carinho para garantir longevidade e bem-estar ao seu companheiro. Podemos reservar um horário com nosso veterinário esta semana?',
  },
  {
    id: 'affectionate',
    label: 'Carinho & Acompanhamento',
    template:
      'Oi, {{clientName}}! Estamos com saudades do(a) {{petName}} aqui na clínica! Como ele(a) está passando? Já se passaram {{daysInactive}} dias desde o último atendimento. Se precisar de uma avaliação clínica ou orientações de rotina, nossa equipe está de portas abertas para recebê-los!',
  },
  {
    id: 'health_check',
    label: 'Revisão de Saúde Geral',
    template:
      'Olá {{clientName}}! A saúde do(a) {{petName}} continua sendo nossa prioridade. Para manter o histórico clínico e a proteção sempre em dia (última visita há {{daysInactive}} dias), que tal agendarmos uma consulta de rotina? Responda a esta mensagem para consultar nossa grade de horários disponíveis!',
  },
]

export function ReengagementPreviewModal({ candidate, onClose }: ReengagementPreviewModalProps) {
  const [selectedPresetId, setSelectedPresetId] = useState('preventive')
  const [copied, setCopied] = useState(false)

  const activePreset = TEMPLATE_PRESETS.find((p) => p.id === selectedPresetId) || TEMPLATE_PRESETS[0]
  const primaryPetName = candidate.petName || 'seu pet'
  const contactPhone = candidate.whatsapp || candidate.phone

  // INTERPOLAÇÃO LOCAL ESTRITA NO FRONTEND (LGPD COMPLIANT - ZERO PII EXPOSTO AO LLM NO PREVIEW)
  const interpolatedMessage = activePreset.template
    .replaceAll('{{clientName}}', candidate.clientName)
    .replaceAll('{{petName}}', primaryPetName)
    .replaceAll('{{daysInactive}}', String(candidate.daysInactive))

  function handleCopy() {
    navigator.clipboard.writeText(interpolatedMessage)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleDirectWhatsApp() {
    const rawPhone = contactPhone?.replace(/\D/g, '') || ''
    if (!rawPhone) {
      alert('Tutor não possui telefone/WhatsApp cadastrado para envio direto.')
      return
    }
    const fullPhone = rawPhone.length <= 11 ? `55${rawPhone}` : rawPhone
    const url = `https://wa.me/${fullPhone}?text=${encodeURIComponent(interpolatedMessage)}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 animate-in fade-in-0 duration-200">
      <div className="relative w-full max-w-lg rounded-lg border border-border bg-popover p-6 text-popover-foreground shadow-sm animate-in fade-in-0 zoom-in-98 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-heading text-base font-semibold tracking-[-0.02em] text-foreground">Simulador de Mensagem de Reengajamento</h3>
              <p className="text-xs text-muted-foreground">Preview com interpolação segura no frontend (LGPD)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-[transform,background-color,color] duration-150 ease-out-strong hover:bg-accent hover:text-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Metadados do Candidato */}
        <div className="mt-4 space-y-1.5 rounded-lg border border-border bg-muted/40 p-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Tutor(a):</span>
            <strong className="text-foreground">{candidate.clientName}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Pet(s):</span>
            <span className="text-foreground font-medium">{primaryPetName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Período de Inatividade:</span>
            <span className="font-semibold tabular-nums text-amber-700 dark:text-amber-300">{candidate.daysInactive} dias sem consulta</span>
          </div>
        </div>

        {/* Seleção do Tipo de Abordagem */}
        <div className="mt-4">
          <label className="mb-1.5 block text-sm font-medium text-foreground">Tom da Abordagem:</label>
          <div className="grid grid-cols-3 gap-2">
            {TEMPLATE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setSelectedPresetId(preset.id)}
                className={`rounded-lg border px-2.5 py-1.5 text-center text-xs font-medium transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 ${
                  selectedPresetId === preset.id
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-accent/40 hover:text-foreground'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Preview da Mensagem (Estilo Balão do WhatsApp) */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
              <MessageSquare className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300" />
              Preview no WhatsApp / Notificação:
            </span>
            <span className="text-xs text-muted-foreground">Interpolado localmente</span>
          </div>

          <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-4 text-sm leading-relaxed text-foreground">
            {interpolatedMessage}
          </div>
        </div>

        {/* Rodapé com ações */}
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-end gap-2 pt-4 border-t border-border">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-4 text-sm font-medium text-foreground transition-[transform,background-color,color,border-color] duration-150 ease-out-strong hover:bg-accent hover:text-accent-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 sm:w-auto"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-700 dark:text-emerald-300" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Copiado!' : 'Copiar Texto'}</span>
          </button>

          {contactPhone && (
            <button
              type="button"
              onClick={handleDirectWhatsApp}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-[transform,background-color] duration-150 ease-out-strong hover:bg-primary/90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-popover sm:w-auto"
            >
              <MessageSquare className="h-4 w-4" />
              <span>Abrir no WhatsApp</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-full items-center justify-center rounded-lg px-4 text-sm font-medium text-muted-foreground transition-[transform,background-color,color] duration-150 ease-out-strong hover:bg-accent hover:text-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 sm:w-auto"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}
