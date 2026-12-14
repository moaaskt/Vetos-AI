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
      bg: 'border-emerald-500/25 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
      icon: CheckCircle,
      iconColor: 'text-emerald-700 dark:text-emerald-300',
    },
    error: {
      bg: 'border-rose-500/25 bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200',
      icon: AlertCircle,
      iconColor: 'text-rose-700 dark:text-rose-300',
    },
    info: {
      bg: 'border-sky-500/25 bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-200',
      icon: Info,
      iconColor: 'text-sky-700 dark:text-sky-300',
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
