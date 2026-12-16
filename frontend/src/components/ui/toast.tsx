import { AlertCircle, CheckCircle, Info, X } from 'lucide-react'
import { useEffect } from 'react'

export interface ToastMessage {
  id: string
  type: 'success' | 'error' | 'info'
  message: string
}

interface ToastProps {
  toast: ToastMessage | null
  onDismiss: () => void
}

export function Toast({ toast, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => {
      onDismiss()
    }, 4500)
    return () => clearTimeout(timer)
  }, [toast, onDismiss])

  if (!toast) return null

  const typeConfig = {
    success: {
      bg: 'badge-success',
      icon: CheckCircle,
      iconColor: 'text-white',
    },
    error: {
      bg: 'badge-danger',
      icon: AlertCircle,
      iconColor: 'text-white',
    },
    info: {
      bg: 'badge-info',
      icon: Info,
      iconColor: 'text-white',
    },
  }[toast.type]

  const Icon = typeConfig.icon

  return (
    <div className="fixed bottom-6 right-6 z-50 max-w-md animate-in fade-in-0 slide-in-from-bottom-2 duration-200">
      <div
        className={`flex items-start gap-3 rounded-lg border p-4 shadow-sm ${typeConfig.bg}`}
        role="alert"
      >
        <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${typeConfig.iconColor}`} />
        <div className="flex-1 text-sm font-medium leading-relaxed">{toast.message}</div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Fechar notificação"
          className="shrink-0 rounded-md p-1 opacity-70 transition-[transform,opacity] duration-150 ease-out-strong hover:opacity-100 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
