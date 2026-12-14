import { useState } from 'react'
import { api } from '../lib/api'

type ShareDocumentModalProps = {
  isOpen: boolean
  onClose: () => void
  documentId: string
  documentType: 'prescription' | 'consent-term'
  tutorName: string
  tutorEmail?: string | null
  tutorPhone?: string | null
  petName: string
  onShareSuccess?: () => void
}

export function ShareDocumentModal({
  isOpen,
  onClose,
  documentId,
  documentType,
  tutorName,
  tutorEmail,
  tutorPhone,
  petName,
  onShareSuccess,
}: ShareDocumentModalProps) {
  const [emailChecked, setEmailChecked] = useState(Boolean(tutorEmail))
  const [whatsappChecked, setWhatsappChecked] = useState(Boolean(tutorPhone))
  const [sharing, setSharing] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  if (!isOpen) return null

  const hasEmail = Boolean(tutorEmail)
  const hasPhone = Boolean(tutorPhone)

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!emailChecked && !whatsappChecked) {
      setFeedback({ type: 'error', message: 'Selecione pelo menos um canal para compartilhamento.' })
      return
    }

    try {
      setSharing(true)
      setFeedback(null)

      const channels: ('EMAIL' | 'WHATSAPP')[] = []
      if (emailChecked && hasEmail) channels.push('EMAIL')
      if (whatsappChecked && hasPhone) channels.push('WHATSAPP')

      const endpoint =
        documentType === 'prescription'
          ? `/prescriptions/${documentId}/share`
          : `/consent-terms/${documentId}/share`

      await api.post(endpoint, { channels })

      setFeedback({
        type: 'success',
        message: 'Documento enfileirado para compartilhamento com sucesso!',
      })

      if (onShareSuccess) {
        onShareSuccess()
      }

      // Fecha o modal após um pequeno delay para o usuário ver o feedback de sucesso
      setTimeout(() => {
        onClose()
        setFeedback(null)
      }, 1500)
    } catch (err: any) {
      console.error(err)
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Falha ao compartilhar o documento. Tente novamente.',
      })
    } finally {
      setSharing(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 animate-in fade-in-0 duration-200">
      <div className="flex w-full max-w-md flex-col overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-sm animate-in fade-in-0 zoom-in-98 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border p-6">
          <div>
            <h3 className="font-heading text-base font-semibold tracking-[-0.02em] text-foreground">Enviar ao Tutor</h3>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Compartilhar documento do(a) {petName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-[transform,background-color,color] duration-150 ease-out-strong hover:bg-accent hover:text-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleShare} className="p-6 space-y-6">
          {feedback && (
            <div
              className={`rounded-lg border px-4 py-3 text-sm font-medium leading-relaxed ${
                feedback.type === 'success'
                  ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300'
              }`}
            >
              {feedback.type === 'success' ? '✓ ' : '⚠ '}
              {feedback.message}
            </div>
          )}

          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Selecione os canais de envio para o tutor <strong className="font-semibold text-foreground">{tutorName}</strong>:
            </p>

            {/* Opção Email */}
            <label
              className={`flex select-none items-start gap-3 rounded-lg border p-4 transition-[background-color,border-color] duration-150 ease-out-strong focus-within:ring-2 focus-within:ring-ring/70 ${
                !hasEmail
                  ? 'cursor-not-allowed border-border bg-muted/40 opacity-60'
                  : emailChecked
                  ? 'cursor-pointer border-primary/50 bg-primary/5'
                  : 'cursor-pointer border-border bg-card hover:border-primary/40 hover:bg-accent/40'
              }`}
            >
              <input
                type="checkbox"
                disabled={!hasEmail || sharing}
                checked={emailChecked}
                onChange={(e) => setEmailChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-input bg-card accent-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:cursor-not-allowed"
              />
              <div className="space-y-1 min-w-0">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  📧 Enviar por E-mail
                </p>
                {hasEmail ? (
                  <p className="truncate text-sm tabular-nums text-muted-foreground select-all">{tutorEmail}</p>
                ) : (
                  <p className="flex items-center gap-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                    ⚠ E-mail não cadastrado no tutor
                  </p>
                )}
              </div>
            </label>

            {/* Opção WhatsApp */}
            <label
              className={`flex select-none items-start gap-3 rounded-lg border p-4 transition-[background-color,border-color] duration-150 ease-out-strong focus-within:ring-2 focus-within:ring-ring/70 ${
                !hasPhone
                  ? 'cursor-not-allowed border-border bg-muted/40 opacity-60'
                  : whatsappChecked
                  ? 'cursor-pointer border-primary/50 bg-primary/5'
                  : 'cursor-pointer border-border bg-card hover:border-primary/40 hover:bg-accent/40'
              }`}
            >
              <input
                type="checkbox"
                disabled={!hasPhone || sharing}
                checked={whatsappChecked}
                onChange={(e) => setWhatsappChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-input bg-card accent-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:cursor-not-allowed"
              />
              <div className="space-y-1 min-w-0">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  💬 Enviar por WhatsApp
                </p>
                {hasPhone ? (
                  <p className="truncate text-sm tabular-nums text-muted-foreground select-all">{tutorPhone}</p>
                ) : (
                  <p className="flex items-center gap-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                    ⚠ Telefone não cadastrado no tutor
                  </p>
                )}
              </div>
            </label>
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={sharing}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-input bg-card px-4 text-sm font-medium text-foreground transition-[transform,background-color,color,border-color] duration-150 ease-out-strong hover:bg-accent hover:text-accent-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={sharing || (!emailChecked && !whatsappChecked)}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-[transform,background-color] duration-150 ease-out-strong hover:bg-primary/90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-popover disabled:pointer-events-none disabled:opacity-50"
            >
              {sharing ? (
                <>
                  <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"></span>
                  Enviando...
                </>
              ) : (
                'Compartilhar'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
