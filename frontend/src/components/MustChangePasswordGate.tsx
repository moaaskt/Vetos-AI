import { useState, type FormEvent } from 'react'
import { CheckCircle2, KeyRound, LogOut } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { extractApiErrorMessage, settingsApi } from '../api/settings'
import { Button } from './ui/button'
import { Input } from './ui/input'

/**
 * Troca obrigatória da senha temporária (convite/reset de equipe).
 *
 * Só aparece quando o login retorna `user.mustChangePassword`; contas demo
 * do quick-login não têm a flag e nunca veem este fluxo. Não é dispensável
 * (sem fechar por fora), mas oferece sair da conta.
 */
export function MustChangePasswordGate() {
  const { user, updateUser, logout } = useAuth()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDone, setIsDone] = useState(false)

  if (!user?.mustChangePassword) return null

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    // Mesma política do backend (ChangePasswordDto).
    if (
      newPassword.length < 8 ||
      !/[a-z]/.test(newPassword) ||
      !/[A-Z]/.test(newPassword) ||
      !/\d/.test(newPassword)
    ) {
      setError(
        'A nova senha precisa ter pelo menos 8 caracteres, com letra maiúscula, letra minúscula e número.',
      )
      return
    }
    if (newPassword !== confirmPassword) {
      setError('A confirmação não confere com a nova senha.')
      return
    }
    if (newPassword === currentPassword) {
      setError('A nova senha precisa ser diferente da senha temporária.')
      return
    }

    setIsSubmitting(true)
    try {
      await settingsApi.changePassword(currentPassword, newPassword)
      setIsDone(true)
    } catch (submitError) {
      setError(
        extractApiErrorMessage(
          submitError,
          'Não foi possível trocar a senha. Confira a senha atual e tente novamente.',
        ),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="must-change-password-title"
        className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-sm animate-in fade-in-0 zoom-in-98 duration-200"
      >
        {isDone ? (
          <div className="space-y-4 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full icon-success">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h2
                id="must-change-password-title"
                className="font-heading text-lg font-semibold tracking-tight text-foreground"
              >
                Senha atualizada
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                A partir de agora, entre com a nova senha que você acabou de definir.
              </p>
            </div>
            <Button
              className="h-10 w-full"
              onClick={() => updateUser({ mustChangePassword: false })}
            >
              Continuar para o painel
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-lg icon-primary">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <h2
                  id="must-change-password-title"
                  className="font-heading text-lg font-semibold tracking-tight text-foreground"
                >
                  Defina sua nova senha
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {user.name ? `${user.name}, você` : 'Você'} entrou com uma senha
                  temporária. Por segurança, troque-a agora para continuar usando o
                  VetOS.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <PasswordField
                label="Senha temporária atual"
                value={currentPassword}
                onChange={setCurrentPassword}
                autoComplete="current-password"
                autoFocus
              />
              <PasswordField
                label="Nova senha"
                value={newPassword}
                onChange={setNewPassword}
                autoComplete="new-password"
                hint="Pelo menos 8 caracteres, com maiúscula, minúscula e número."
              />
              <PasswordField
                label="Confirmar nova senha"
                value={confirmPassword}
                onChange={setConfirmPassword}
                autoComplete="new-password"
              />

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border alert-danger px-4 py-3 text-sm font-medium text-foreground"
                >
                  {error}
                </div>
              )}

              <Button type="submit" className="h-10 w-full" disabled={isSubmitting}>
                {isSubmitting ? 'Trocando senha...' : 'Trocar senha e continuar'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="h-9 w-full text-muted-foreground"
                onClick={logout}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sair da conta
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  hint,
  autoFocus = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete: string
  hint?: string
  autoFocus?: boolean
}) {
  return (
    <label className="block space-y-2">
      <span className="block text-sm font-medium text-foreground">{label}</span>
      <Input
        type="password"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        required
        className="h-10 bg-card"
      />
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  )
}
