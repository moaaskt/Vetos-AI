import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Input } from '../../components/ui/input'

/** Peças compartilhadas pelas páginas de Configurações (Clinical Sanctuary). */

export const selectClassName =
  'flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground transition-[border-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:cursor-not-allowed disabled:opacity-50'

export function SettingsBackLink() {
  return (
    <Link
      to="/settings"
      className="inline-flex min-h-9 items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-[color,transform] duration-150 ease-out-strong hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97]"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      Voltar para Configurações
    </Link>
  )
}

export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="border-b border-border px-5 py-4">
        <h2 className="font-heading text-base font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        {description && (
          <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      <div className="space-y-4 p-5">{children}</div>
    </section>
  )
}

type FieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  required?: boolean
  disabled?: boolean
  hint?: string
  error?: string
  autoComplete?: string
  inputMode?: 'text' | 'email' | 'tel' | 'url' | 'numeric'
  className?: string
}

export function SettingsField({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  required = false,
  disabled = false,
  hint,
  error,
  autoComplete,
  inputMode,
  className,
}: FieldProps) {
  return (
    <label className={`block space-y-2 ${className ?? ''}`}>
      <span className="block text-sm font-medium text-foreground">
        {label} {required && <span className="text-primary">*</span>}
      </span>
      <Input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        disabled={disabled}
        autoComplete={autoComplete}
        inputMode={inputMode}
        aria-invalid={Boolean(error)}
        className="h-10 bg-card"
      />
      {error ? (
        <span role="alert" className="block text-xs font-medium text-destructive">
          {error}
        </span>
      ) : hint ? (
        <span className="block text-xs text-muted-foreground">{hint}</span>
      ) : null}
    </label>
  )
}

/** Interruptor sólido: ligado = teal sólido, desligado = neutro sólido. */
export function SettingsToggle({
  label,
  description,
  checked,
  onChange,
  disabled = false,
}: {
  label: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{label}</p>
        {description && (
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-[transform] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 ${
          checked ? 'solid-primary' : 'solid-neutral'
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-[left] duration-150 ease-out-strong ${
            checked ? 'left-[22px]' : 'left-0.5'
          }`}
        />
      </button>
    </div>
  )
}

export function ReadOnlyNotice({ message }: { message: string }) {
  return (
    <div role="note" className="flex items-center gap-3 rounded-lg border alert-info px-4 py-3 text-sm font-medium text-foreground">
      <span className="inline-flex shrink-0 items-center rounded-full badge-info px-2.5 py-0.5 text-xs font-medium">
        Somente leitura
      </span>
      <span>{message}</span>
    </div>
  )
}
