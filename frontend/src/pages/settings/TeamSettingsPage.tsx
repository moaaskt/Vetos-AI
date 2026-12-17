import { useEffect, useState, type FormEvent } from 'react'
import { Check, Copy, KeyRound, Loader2, ShieldAlert, UserPlus } from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'
import { Modal } from '../../components/Modal'
import { Button } from '../../components/ui/button'
import { Skeleton } from '../../components/ui/skeleton'
import { Toast, type ToastMessage } from '../../components/ui/toast'
import { useAuth } from '../../context/AuthContext'
import {
  extractApiErrorMessage,
  settingsApi,
  type TeamMember,
  type TeamRole,
} from '../../api/settings'
import { formatDateWithPreferences, useDisplayPreferences } from '../../lib/datePreferences'
import {
  ReadOnlyNotice,
  SettingsBackLink,
  SettingsField,
  selectClassName,
} from './settings-shared'

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Administrador',
  STAFF: 'Equipe',
  SUPERADMIN: 'Super admin',
}

const ROLE_DESCRIPTIONS: Record<TeamRole, string> = {
  ADMIN:
    'Acesso total: atendimento, perfil da clínica, equipe e permissões, preferências e faturamento.',
  STAFF:
    'Acesso ao dia a dia: agenda, pacientes, prontuários e mensagens. Não gerencia a equipe nem as configurações da clínica.',
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type ConfirmAction =
  | { kind: 'toggle-active'; member: TeamMember }
  | { kind: 'change-role'; member: TeamMember; nextRole: TeamRole }
  | { kind: 'reset-password'; member: TeamMember }

type TemporaryPasswordInfo = {
  memberName: string
  memberEmail: string
  password: string
  isReset: boolean
}

export function TeamSettingsPage() {
  const { user } = useAuth()
  const preferences = useDisplayPreferences()
  // Só ADMIN gerencia a equipe; STAFF vê a lista em somente leitura.
  const canManage =
    user?.role === 'ADMIN' || (user?.role === 'SUPERADMIN' && user?.isImpersonating)

  const [members, setMembers] = useState<TeamMember[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const [isInviteOpen, setIsInviteOpen] = useState(false)
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null)
  const [temporaryPassword, setTemporaryPassword] = useState<TemporaryPasswordInfo | null>(null)

  function showToast(type: ToastMessage['type'], message: string) {
    setToast({ id: `${Date.now()}`, type, message })
  }

  async function loadTeam() {
    setIsLoading(true)
    setLoadError('')
    try {
      setMembers(await settingsApi.getTeam())
    } catch (error) {
      setLoadError(extractApiErrorMessage(error, 'Não foi possível carregar a equipe.'))
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let isMounted = true
    async function loadInitialTeam() {
      try {
        const team = await settingsApi.getTeam()
        if (isMounted) setMembers(team)
      } catch (error) {
        if (isMounted) {
          setLoadError(extractApiErrorMessage(error, 'Não foi possível carregar a equipe.'))
        }
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }
    loadInitialTeam()
    return () => {
      isMounted = false
    }
  }, [])

  function upsertMember(member: TeamMember | null) {
    if (!member?.id) return
    setMembers((current) => {
      const exists = current.some((item) => item.id === member.id)
      return exists
        ? current.map((item) => (item.id === member.id ? { ...item, ...member } : item))
        : [...current, member]
    })
  }

  async function runConfirmAction() {
    if (!confirmAction) return
    const { member } = confirmAction
    setBusyMemberId(member.id)
    try {
      if (confirmAction.kind === 'toggle-active') {
        const nextActive = member.isActive === false
        const updated = await settingsApi.updateMember(member.id, { isActive: nextActive })
        upsertMember(updated ?? { ...member, isActive: nextActive })
        showToast(
          'success',
          nextActive
            ? `${member.name ?? member.email} foi reativado(a) e já pode entrar.`
            : `${member.name ?? member.email} foi desativado(a) e não consegue mais entrar.`,
        )
      } else if (confirmAction.kind === 'change-role') {
        const updated = await settingsApi.updateMember(member.id, {
          role: confirmAction.nextRole,
        })
        upsertMember(updated ?? { ...member, role: confirmAction.nextRole })
        showToast(
          'success',
          `${member.name ?? member.email} agora é ${ROLE_LABELS[confirmAction.nextRole].toLowerCase()}.`,
        )
      } else {
        const result = await settingsApi.resetMemberPassword(member.id)
        upsertMember(result.member)
        if (result.temporaryPassword) {
          setTemporaryPassword({
            memberName: member.name ?? member.email,
            memberEmail: member.email,
            password: result.temporaryPassword,
            isReset: true,
          })
        } else {
          showToast('success', 'Senha redefinida. A nova senha temporária foi gerada pelo servidor.')
        }
      }
      setConfirmAction(null)
    } catch (error) {
      // Ex.: último administrador, auto-desativação — mostra a mensagem da API.
      showToast(
        'error',
        extractApiErrorMessage(error, 'Não foi possível concluir a alteração.'),
      )
      setConfirmAction(null)
    } finally {
      setBusyMemberId(null)
    }
  }

  const activeAdmins = members.filter(
    (member) => member.role === 'ADMIN' && member.isActive !== false,
  ).length

  return (
    <div className="space-y-6">
      <SettingsBackLink />
      <PageHeader
        title="Equipe e Permissões"
        description="Quem tem acesso à clínica e com qual nível de permissão. Convites geram uma senha temporária para o primeiro acesso."
        action={
          canManage ? (
            <Button onClick={() => setIsInviteOpen(true)} className="h-10 gap-2">
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Convidar membro
            </Button>
          ) : undefined
        }
      />

      {!canManage && !isLoading && (
        <ReadOnlyNotice message="Seu papel (equipe) pode ver quem faz parte da clínica, mas só administradores podem convidar, alterar papéis ou desativar membros." />
      )}

      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-lg border alert-danger px-4 py-3 text-sm font-medium text-foreground"
        >
          <span className="min-w-0 flex-1">{loadError}</span>
          <Button type="button" variant="outline" size="sm" onClick={loadTeam}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <section
          aria-label="Membros da equipe"
          className="overflow-hidden rounded-lg border border-border bg-card"
        >
          {isLoading ? (
            <div className="divide-y divide-border" aria-hidden="true">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="flex items-center gap-4 px-5 py-4">
                  <Skeleton className="h-11 w-11 shrink-0 rounded-full bg-muted" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-44 rounded bg-muted" />
                    <Skeleton className="h-4 w-64 max-w-full rounded bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          ) : members.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">
              Nenhum membro encontrado. {canManage && 'Convide o primeiro membro da equipe.'}
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {members.map((member) => {
                const isSelf = member.id === user?.id || member.email === user?.email
                const isActive = member.isActive !== false
                const isBusy = busyMemberId === member.id
                return (
                  <li key={member.id} className="px-4 py-4 sm:px-5">
                    <div className="flex flex-wrap items-center gap-4">
                      <span
                        aria-hidden="true"
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-heading text-base font-semibold ${
                          member.role === 'ADMIN' ? 'solid-primary' : 'solid-neutral'
                        }`}
                      >
                        {(member.name ?? member.email).trim().charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-heading text-base font-semibold tracking-tight text-foreground">
                            {member.name ?? member.email}
                          </span>
                          <span
                            className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              member.role === 'ADMIN' ? 'badge-primary' : 'badge-neutral'
                            }`}
                          >
                            {ROLE_LABELS[member.role] ?? member.role}
                          </span>
                          <span
                            className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              isActive ? 'badge-success' : 'badge-danger'
                            }`}
                          >
                            {isActive ? 'Ativo' : 'Inativo'}
                          </span>
                          {isSelf && (
                            <span className="inline-flex shrink-0 items-center rounded-full badge-info px-2.5 py-0.5 text-xs font-medium">
                              Você
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 truncate text-sm text-muted-foreground">
                          {member.email}
                          {member.createdAt && (
                            <span className="tabular-nums">
                              {' · desde '}
                              {formatDateWithPreferences(member.createdAt, preferences)}
                            </span>
                          )}
                        </p>
                      </div>

                      {canManage && member.role !== 'SUPERADMIN' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="sr-only" htmlFor={`role-${member.id}`}>
                            Papel de {member.name ?? member.email}
                          </label>
                          <select
                            id={`role-${member.id}`}
                            value={member.role === 'ADMIN' ? 'ADMIN' : 'STAFF'}
                            disabled={isBusy}
                            onChange={(event) => {
                              const nextRole = event.target.value as TeamRole
                              if (nextRole !== member.role) {
                                setConfirmAction({ kind: 'change-role', member, nextRole })
                              }
                            }}
                            className={`${selectClassName} h-9 sm:w-44`}
                          >
                            <option value="ADMIN">Administrador</option>
                            <option value="STAFF">Equipe</option>
                          </select>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-9 gap-1.5"
                            disabled={isBusy}
                            onClick={() => setConfirmAction({ kind: 'reset-password', member })}
                          >
                            <KeyRound className="h-4 w-4" aria-hidden="true" />
                            Redefinir senha
                          </Button>
                          <Button
                            type="button"
                            variant={isActive ? 'ghost' : 'outline'}
                            size="sm"
                            className={`h-9 ${isActive ? 'text-destructive hover:text-destructive' : ''}`}
                            disabled={isBusy}
                            onClick={() => setConfirmAction({ kind: 'toggle-active', member })}
                          >
                            {isBusy ? (
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : isActive ? (
                              'Desativar'
                            ) : (
                              'Reativar'
                            )}
                          </Button>
                        </div>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      {!isLoading && !loadError && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {members.length} {members.length === 1 ? 'membro' : 'membros'} · {activeAdmins}{' '}
          {activeAdmins === 1 ? 'administrador ativo' : 'administradores ativos'}. A clínica
          precisa manter pelo menos um administrador ativo.
        </p>
      )}

      {isInviteOpen && (
        <InviteMemberModal
          onClose={() => setIsInviteOpen(false)}
          onInvited={(member, password) => {
            setIsInviteOpen(false)
            if (member?.id) upsertMember(member)
            else loadTeam()
            if (password) {
              setTemporaryPassword({
                memberName: member?.name ?? 'Novo membro',
                memberEmail: member?.email ?? '',
                password,
                isReset: false,
              })
            } else {
              showToast('success', 'Convite criado com sucesso.')
            }
          }}
          onError={(message) => showToast('error', message)}
        />
      )}

      {confirmAction && (
        <Modal title={confirmTitle(confirmAction)} onClose={() => setConfirmAction(null)}>
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              {confirmDescription(confirmAction)}
            </p>
            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              <Button type="button" variant="ghost" onClick={() => setConfirmAction(null)}>
                Cancelar
              </Button>
              <Button
                type="button"
                className="h-9"
                variant={
                  confirmAction.kind === 'toggle-active' &&
                  confirmAction.member.isActive !== false
                    ? 'destructive'
                    : 'default'
                }
                disabled={busyMemberId === confirmAction.member.id}
                onClick={runConfirmAction}
              >
                {busyMemberId === confirmAction.member.id
                  ? 'Aplicando...'
                  : confirmButtonLabel(confirmAction)}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {temporaryPassword && (
        <TemporaryPasswordModal
          info={temporaryPassword}
          onClose={() => setTemporaryPassword(null)}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}

function confirmTitle(action: ConfirmAction): string {
  const name = action.member.name ?? action.member.email
  switch (action.kind) {
    case 'toggle-active':
      return action.member.isActive === false ? `Reativar ${name}?` : `Desativar ${name}?`
    case 'change-role':
      return `Alterar papel de ${name}?`
    case 'reset-password':
      return `Redefinir a senha de ${name}?`
  }
}

function confirmDescription(action: ConfirmAction): string {
  const name = action.member.name ?? action.member.email
  switch (action.kind) {
    case 'toggle-active':
      return action.member.isActive === false
        ? `${name} volta a conseguir entrar no VetOS com a senha atual.`
        : `${name} perde o acesso ao VetOS imediatamente. O histórico e os registros feitos por essa pessoa são mantidos, e o acesso pode ser reativado depois.`
    case 'change-role':
      return `${name} passa a ser ${ROLE_LABELS[action.nextRole].toLowerCase()}. ${ROLE_DESCRIPTIONS[action.nextRole]}`
    case 'reset-password':
      return `Uma nova senha temporária será gerada para ${name} e a senha atual deixa de funcionar. No próximo acesso, a pessoa precisará definir uma senha nova.`
  }
}

function confirmButtonLabel(action: ConfirmAction): string {
  switch (action.kind) {
    case 'toggle-active':
      return action.member.isActive === false ? 'Reativar membro' : 'Desativar membro'
    case 'change-role':
      return 'Alterar papel'
    case 'reset-password':
      return 'Gerar nova senha'
  }
}

function InviteMemberModal({
  onClose,
  onInvited,
  onError,
}: {
  onClose: () => void
  onInvited: (member: TeamMember | null, temporaryPassword: string | null) => void
  onError: (message: string) => void
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<TeamRole>('STAFF')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (!name.trim()) {
      setError('Informe o nome do membro.')
      return
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Informe um e-mail válido, ex.: ana@clinica.com.br.')
      return
    }
    setIsSubmitting(true)
    try {
      const result = await settingsApi.inviteMember({
        name: name.trim(),
        email: email.trim(),
        role,
      })
      onInvited(
        result.member ?? { id: '', name: name.trim(), email: email.trim(), role, isActive: true },
        result.temporaryPassword,
      )
    } catch (submitError) {
      const message = extractApiErrorMessage(
        submitError,
        'Não foi possível convidar o membro. Verifique os dados e tente novamente.',
      )
      setError(message)
      onError(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal title="Convidar membro da equipe" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <SettingsField
          label="Nome"
          value={name}
          onChange={setName}
          placeholder="Ex.: Ana Souza"
          required
          autoComplete="name"
        />
        <SettingsField
          label="E-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
          placeholder="ana@clinica.com.br"
          hint="É o e-mail que a pessoa usará para entrar no VetOS."
          required
        />

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-foreground">Papel e permissões</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(['ADMIN', 'STAFF'] as TeamRole[]).map((option) => {
              const isSelected = role === option
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setRole(option)}
                  className={`rounded-lg border p-3.5 text-left transition-[transform,border-color,background-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] ${
                    isSelected ? 'surface-selected' : 'border-border bg-card hover:border-primary/40'
                  }`}
                >
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      option === 'ADMIN' ? 'badge-primary' : 'badge-neutral'
                    }`}
                  >
                    {ROLE_LABELS[option]}
                  </span>
                  <span className="mt-2 block text-xs leading-relaxed text-muted-foreground">
                    {ROLE_DESCRIPTIONS[option]}
                  </span>
                </button>
              )
            })}
          </div>
        </fieldset>

        {error && (
          <div
            role="alert"
            className="rounded-lg border alert-danger px-4 py-3 text-sm font-medium text-foreground"
          >
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" className="h-9 gap-2" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isSubmitting ? 'Criando convite...' : 'Criar convite'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function TemporaryPasswordModal({
  info,
  onClose,
}: {
  info: TemporaryPasswordInfo
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(info.password)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Modal
      title={info.isReset ? 'Nova senha temporária' : 'Convite criado'}
      onClose={onClose}
    >
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-muted-foreground">
          {info.isReset
            ? `Entregue esta senha para ${info.memberName} (${info.memberEmail}).`
            : `${info.memberName} (${info.memberEmail}) já pode entrar no VetOS com a senha temporária abaixo.`}{' '}
          No primeiro acesso, a pessoa precisará definir uma senha nova.
        </p>

        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-3">
          <code className="min-w-0 flex-1 break-all font-mono text-base font-semibold tracking-wide text-foreground">
            {info.password}
          </code>
          <Button type="button" variant="outline" size="sm" className="h-9 shrink-0 gap-1.5" onClick={copyPassword}>
            {copied ? (
              <Check className="h-4 w-4 text-primary" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            {copied ? 'Copiada' : 'Copiar'}
          </Button>
        </div>

        <div className="flex items-start gap-3 rounded-lg border alert-warning px-4 py-3 text-sm font-medium text-foreground">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          <span>
            Guarde ou envie esta senha agora: por segurança, ela é exibida uma única vez e
            não poderá ser consultada depois. Se perder, use “Redefinir senha”.
          </span>
        </div>

        <div className="flex items-center justify-end border-t border-border pt-4">
          <Button type="button" className="h-9" onClick={onClose}>
            Entendi, guardei a senha
          </Button>
        </div>
      </div>
    </Modal>
  )
}
