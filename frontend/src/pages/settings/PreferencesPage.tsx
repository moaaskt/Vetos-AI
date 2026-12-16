import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Loader2, Save } from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'
import { Button } from '../../components/ui/button'
import { Skeleton } from '../../components/ui/skeleton'
import { Toast, type ToastMessage } from '../../components/ui/toast'
import { useAuth } from '../../context/AuthContext'
import {
  DEFAULT_REMINDER_STATE,
  extractApiErrorMessage,
  parseReminderPreferences,
  serializeReminderPreferences,
  settingsApi,
  type ReminderUiState,
} from '../../api/settings'
import {
  DATE_FORMAT_OPTIONS,
  cacheDisplayPreferences,
  formatDateTimeWithPreferences,
  formatDateWithPreferences,
  type DateFormatPreference,
} from '../../lib/datePreferences'
import {
  ReadOnlyNotice,
  SettingsBackLink,
  SettingsSection,
  SettingsToggle,
  selectClassName,
} from './settings-shared'

const BRAZILIAN_TIMEZONES = [
  'America/Sao_Paulo',
  'America/Fortaleza',
  'America/Recife',
  'America/Bahia',
  'America/Belem',
  'America/Araguaina',
  'America/Santarem',
  'America/Manaus',
  'America/Campo_Grande',
  'America/Cuiaba',
  'America/Porto_Velho',
  'America/Boa_Vista',
  'America/Rio_Branco',
  'America/Noronha',
]

const WORLD_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Mexico_City',
  'America/Bogota',
  'America/Lima',
  'America/Santiago',
  'America/Argentina/Buenos_Aires',
  'Europe/Lisbon',
  'Europe/London',
  'Europe/Madrid',
  'Europe/Paris',
  'Africa/Luanda',
  'Asia/Dubai',
  'Asia/Tokyo',
  'Australia/Sydney',
]

const ADVANCE_HOUR_OPTIONS = [1, 2, 6, 12, 24, 48, 72]
const VACCINE_DAY_OPTIONS = [1, 3, 7, 14, 30]

function timezoneLabel(timezone: string): string {
  const city = timezone.split('/').pop()?.replace(/_/g, ' ') ?? timezone
  try {
    const offset = new Intl.DateTimeFormat('pt-BR', {
      timeZone: timezone,
      timeZoneName: 'shortOffset',
    })
      .formatToParts(new Date())
      .find((part) => part.type === 'timeZoneName')?.value
    return offset ? `${city} (${timezone} · ${offset})` : `${city} (${timezone})`
  } catch {
    return timezone
  }
}

export function PreferencesPage() {
  const { user } = useAuth()
  // Preferências são da clínica: STAFF consulta, ADMIN altera.
  const canEdit =
    user?.role === 'ADMIN' || (user?.role === 'SUPERADMIN' && user?.isImpersonating)

  const [timezone, setTimezone] = useState('America/Sao_Paulo')
  const [dateFormat, setDateFormat] = useState<DateFormatPreference>('DD/MM/YYYY')
  const [reminders, setReminders] = useState<ReminderUiState>({ ...DEFAULT_REMINDER_STATE })
  const [rawReminderPreferences, setRawReminderPreferences] = useState<unknown>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  function showToast(type: ToastMessage['type'], message: string) {
    setToast({ id: `${Date.now()}`, type, message })
  }

  function applyPreferences(preferences: Awaited<ReturnType<typeof settingsApi.getPreferences>>) {
    const nextTimezone = preferences.timezone ?? 'America/Sao_Paulo'
    const nextDateFormat = (preferences.dateFormat as DateFormatPreference) ?? 'DD/MM/YYYY'
    setTimezone(nextTimezone)
    setDateFormat(
      DATE_FORMAT_OPTIONS.some((option) => option.value === nextDateFormat)
        ? nextDateFormat
        : 'DD/MM/YYYY',
    )
    setReminders(parseReminderPreferences(preferences.reminderPreferences))
    setRawReminderPreferences(preferences.reminderPreferences ?? null)
    cacheDisplayPreferences({ timezone: nextTimezone, dateFormat: nextDateFormat })
  }

  async function loadPreferences() {
    setIsLoading(true)
    setLoadError('')
    try {
      applyPreferences(await settingsApi.getPreferences())
    } catch (error) {
      setLoadError(
        extractApiErrorMessage(error, 'Não foi possível carregar as preferências gerais.'),
      )
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let isMounted = true
    async function loadInitialPreferences() {
      try {
        const preferences = await settingsApi.getPreferences()
        if (isMounted) applyPreferences(preferences)
      } catch (error) {
        if (isMounted) {
          setLoadError(
            extractApiErrorMessage(error, 'Não foi possível carregar as preferências gerais.'),
          )
        }
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }
    loadInitialPreferences()
    return () => {
      isMounted = false
    }
    // applyPreferences só usa setters estáveis; roda uma vez na montagem.
  }, [])

  const timezoneOptions = useMemo(() => {
    const known = [...BRAZILIAN_TIMEZONES, ...WORLD_TIMEZONES]
    return known.includes(timezone) ? known : [timezone, ...known]
  }, [timezone])

  const examplePreferences = { timezone, dateFormat }
  const now = new Date()

  function toggleAdvanceHour(hours: number) {
    // O backend aceita no máximo 5 antecedências por lembrete.
    if (
      !reminders.appointmentAdvanceHours.includes(hours) &&
      reminders.appointmentAdvanceHours.length >= 5
    ) {
      setFormError('Escolha no máximo 5 antecedências para o lembrete de consulta.')
      return
    }
    setReminders((current) => ({
      ...current,
      appointmentAdvanceHours: current.appointmentAdvanceHours.includes(hours)
        ? current.appointmentAdvanceHours.filter((item) => item !== hours)
        : [...current.appointmentAdvanceHours, hours].sort((a, b) => a - b),
    }))
    setFormError('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canEdit) return
    if (reminders.enabled && !reminders.email && !reminders.whatsapp) {
      setFormError('Com os lembretes ligados, escolha pelo menos um canal (e-mail ou WhatsApp).')
      return
    }
    if (reminders.enabled && reminders.appointmentAdvanceHours.length === 0) {
      setFormError('Escolha pelo menos uma antecedência para o lembrete de consulta.')
      return
    }
    setFormError('')
    setIsSaving(true)
    try {
      const reminderPreferences = serializeReminderPreferences(
        rawReminderPreferences,
        reminders,
      )
      const updated = await settingsApi.updatePreferences({
        timezone,
        dateFormat,
        reminderPreferences,
      })
      setRawReminderPreferences(updated.reminderPreferences ?? reminderPreferences)
      cacheDisplayPreferences({
        timezone: updated.timezone ?? timezone,
        dateFormat: (updated.dateFormat as DateFormatPreference) ?? dateFormat,
      })
      showToast('success', 'Preferências gerais salvas com sucesso.')
    } catch (error) {
      showToast(
        'error',
        extractApiErrorMessage(error, 'Não foi possível salvar as preferências gerais.'),
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <SettingsBackLink />
      <PageHeader
        title="Preferências Gerais"
        description="Fuso horário, formato de data e comportamento padrão dos lembretes automáticos da clínica."
      />

      {!canEdit && !isLoading && (
        <ReadOnlyNotice message="Seu papel (equipe) pode consultar as preferências, mas só administradores podem alterá-las." />
      )}

      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-lg border alert-danger px-4 py-3 text-sm font-medium text-foreground"
        >
          <span className="min-w-0 flex-1">{loadError}</span>
          <Button type="button" variant="outline" size="sm" onClick={loadPreferences}>
            Tentar novamente
          </Button>
        </div>
      ) : isLoading ? (
        <div className="space-y-4" aria-hidden="true">
          <Skeleton className="h-56 rounded-lg bg-muted" />
          <Skeleton className="h-72 rounded-lg bg-muted" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <SettingsSection
            title="Fuso horário e formato de data"
            description="Aplicados nas datas exibidas no painel, na lista de clientes e na equipe."
          >
            <label className="block space-y-2">
              <span className="block text-sm font-medium text-foreground">Fuso horário</span>
              <select
                value={timezone}
                disabled={!canEdit}
                onChange={(event) => setTimezone(event.target.value)}
                className={selectClassName}
              >
                <optgroup label="Brasil">
                  {timezoneOptions
                    .filter((option) => BRAZILIAN_TIMEZONES.includes(option))
                    .map((option) => (
                      <option key={option} value={option}>
                        {timezoneLabel(option)}
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Outros fusos">
                  {timezoneOptions
                    .filter((option) => !BRAZILIAN_TIMEZONES.includes(option))
                    .map((option) => (
                      <option key={option} value={option}>
                        {timezoneLabel(option)}
                      </option>
                    ))}
                </optgroup>
              </select>
            </label>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-foreground">Formato de data</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {DATE_FORMAT_OPTIONS.map((option) => {
                  const isSelected = dateFormat === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={isSelected}
                      disabled={!canEdit}
                      onClick={() => setDateFormat(option.value)}
                      className={`rounded-lg border p-3.5 text-left transition-[transform,border-color,background-color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 ${
                        isSelected
                          ? 'surface-selected'
                          : 'border-border bg-card hover:border-primary/40'
                      }`}
                    >
                      <span className="block font-mono text-sm font-semibold text-foreground">
                        {option.value}
                      </span>
                      <span className="mt-1 block text-xs tabular-nums text-muted-foreground">
                        Hoje: {formatDateWithPreferences(now, { timezone, dateFormat: option.value })}
                      </span>
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <div className="flex flex-wrap items-center gap-3 rounded-lg border alert-info px-4 py-3 text-sm text-foreground">
              <span className="inline-flex shrink-0 items-center rounded-full badge-info px-2.5 py-0.5 text-xs font-medium">
                Exemplo ao vivo
              </span>
              <span className="tabular-nums">
                Agora na clínica: <strong>{formatDateTimeWithPreferences(now, examplePreferences)}</strong>
                {' · '}
                {timezoneLabel(timezone)}
              </span>
            </div>
          </SettingsSection>

          <SettingsSection
            title="Lembretes automáticos"
            description="Comportamento padrão dos avisos de consulta e vacina enviados aos tutores."
          >
            <SettingsToggle
              label="Lembretes ligados"
              description="Quando desligado, nenhum lembrete automático é enviado."
              checked={reminders.enabled}
              disabled={!canEdit}
              onChange={(enabled) => {
                setReminders((current) => ({ ...current, enabled }))
                setFormError('')
              }}
            />

            <div className="space-y-4 border-t border-border pt-4">
              <SettingsToggle
                label="Canal: e-mail"
                description="Enviar lembretes para o e-mail do tutor."
                checked={reminders.email}
                disabled={!canEdit || !reminders.enabled}
                onChange={(email) => {
                  setReminders((current) => ({ ...current, email }))
                  setFormError('')
                }}
              />
              <SettingsToggle
                label="Canal: WhatsApp"
                description="Enviar lembretes para o WhatsApp do tutor."
                checked={reminders.whatsapp}
                disabled={!canEdit || !reminders.enabled}
                onChange={(whatsapp) => {
                  setReminders((current) => ({ ...current, whatsapp }))
                  setFormError('')
                }}
              />
            </div>

            <fieldset className="space-y-2 pt-2">
              <legend className="text-sm font-medium text-foreground">
                Antecedência do lembrete de consulta
              </legend>
              <p className="text-xs text-muted-foreground">
                Pode escolher mais de uma: o tutor recebe um aviso em cada antecedência.
              </p>
              <div className="flex flex-wrap gap-2">
                {ADVANCE_HOUR_OPTIONS.map((hours) => {
                  const isSelected = reminders.appointmentAdvanceHours.includes(hours)
                  return (
                    <button
                      key={hours}
                      type="button"
                      aria-pressed={isSelected}
                      disabled={!canEdit || !reminders.enabled}
                      onClick={() => toggleAdvanceHour(hours)}
                      className={`min-h-9 rounded-full border px-3.5 py-1.5 text-sm font-medium tabular-nums transition-[transform,border-color,background-color,color] duration-150 ease-out-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 ${
                        isSelected
                          ? 'badge-primary'
                          : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground'
                      }`}
                    >
                      {hours === 1 ? '1 hora antes' : `${hours} horas antes`}
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <label className="block space-y-2 border-t border-border pt-4">
              <span className="block text-sm font-medium text-foreground">
                Antecedência do lembrete de vacina
              </span>
              <select
                value={reminders.vaccineAdvanceDays}
                disabled={!canEdit || !reminders.enabled}
                onChange={(event) =>
                  setReminders((current) => ({
                    ...current,
                    vaccineAdvanceDays: Number(event.target.value),
                  }))
                }
                className={`${selectClassName} sm:max-w-xs`}
              >
                {(VACCINE_DAY_OPTIONS.includes(reminders.vaccineAdvanceDays)
                  ? VACCINE_DAY_OPTIONS
                  : [reminders.vaccineAdvanceDays, ...VACCINE_DAY_OPTIONS]
                ).map((days) => (
                  <option key={days} value={days}>
                    {days === 1 ? '1 dia antes do vencimento' : `${days} dias antes do vencimento`}
                  </option>
                ))}
              </select>
            </label>

            {formError && (
              <div
                role="alert"
                className="rounded-lg border alert-danger px-4 py-3 text-sm font-medium text-foreground"
              >
                {formError}
              </div>
            )}
          </SettingsSection>

          {canEdit && (
            <div className="flex items-center justify-end">
              <Button type="submit" className="h-10 gap-2" disabled={isSaving}>
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-4 w-4" aria-hidden="true" />
                )}
                {isSaving ? 'Salvando...' : 'Salvar preferências'}
              </Button>
            </div>
          )}
        </form>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}
