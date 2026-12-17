import { useEffect, useState } from 'react'

/**
 * Preferências de exibição da clínica (fuso + formato de data).
 *
 * A fonte da verdade é o backend (`GET/PATCH /settings/preferences`); aqui
 * fica só um cache local para formatar datas sem uma chamada por tela.
 * O cache é atualizado ao carregar/salvar as Preferências Gerais, ao abrir
 * o Perfil da Clínica e uma vez por sessão no Layout.
 */

export type DateFormatPreference = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD'

export type DisplayPreferences = {
  timezone: string
  dateFormat: DateFormatPreference
}

export const DATE_FORMAT_OPTIONS: { value: DateFormatPreference; label: string }[] = [
  { value: 'DD/MM/YYYY', label: 'DD/MM/AAAA (31/12/2026)' },
  { value: 'MM/DD/YYYY', label: 'MM/DD/AAAA (12/31/2026)' },
  { value: 'YYYY-MM-DD', label: 'AAAA-MM-DD (2026-12-31)' },
]

const CACHE_KEY = 'vetos_preferences'
const PREFERENCES_CHANGED_EVENT = 'vetos:preferences-changed'

export const DEFAULT_DISPLAY_PREFERENCES: DisplayPreferences = {
  timezone: 'America/Sao_Paulo',
  dateFormat: 'DD/MM/YYYY',
}

function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat('pt-BR', { timeZone: timezone })
    return true
  } catch {
    return false
  }
}

function normalizePreferences(raw: unknown): DisplayPreferences {
  const source = (raw ?? {}) as Partial<DisplayPreferences>
  const timezone =
    typeof source.timezone === 'string' && isValidTimezone(source.timezone)
      ? source.timezone
      : DEFAULT_DISPLAY_PREFERENCES.timezone
  const dateFormat = DATE_FORMAT_OPTIONS.some((option) => option.value === source.dateFormat)
    ? (source.dateFormat as DateFormatPreference)
    : DEFAULT_DISPLAY_PREFERENCES.dateFormat
  return { timezone, dateFormat }
}

/**
 * Valida preferências vindas de fora (ex.: timezone/dateFormat da clínica
 * no detalhe do pet do tutor) SEM tocar o cache local — esse cache é
 * global e pertence à sessão principal; a área do tutor aplica as
 * preferências da clínica localmente, por tela.
 */
export function resolveDisplayPreferences(raw: {
  timezone?: string | null
  dateFormat?: string | null
} | null | undefined): DisplayPreferences {
  return normalizePreferences(raw)
}

export function getCachedDisplayPreferences(): DisplayPreferences {
  try {
    const stored = localStorage.getItem(CACHE_KEY)
    return normalizePreferences(stored ? JSON.parse(stored) : null)
  } catch {
    return DEFAULT_DISPLAY_PREFERENCES
  }
}

/** Atualiza o cache local (merge) e avisa as telas montadas. */
export function cacheDisplayPreferences(partial: Partial<DisplayPreferences>): DisplayPreferences {
  const defined = Object.fromEntries(
    Object.entries(partial).filter(([, value]) => value !== undefined),
  )
  const next = normalizePreferences({ ...getCachedDisplayPreferences(), ...defined })
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(next))
  } catch {
    // Cache é otimização: sem localStorage a formatação usa o padrão.
  }
  window.dispatchEvent(new CustomEvent(PREFERENCES_CHANGED_EVENT, { detail: next }))
  return next
}

/** Hook para telas que exibem datas reagirem à troca de preferência. */
export function useDisplayPreferences(): DisplayPreferences {
  const [preferences, setPreferences] = useState<DisplayPreferences>(getCachedDisplayPreferences)

  useEffect(() => {
    const onChanged = () => setPreferences(getCachedDisplayPreferences())
    window.addEventListener(PREFERENCES_CHANGED_EVENT, onChanged)
    window.addEventListener('storage', onChanged)
    return () => {
      window.removeEventListener(PREFERENCES_CHANGED_EVENT, onChanged)
      window.removeEventListener('storage', onChanged)
    }
  }, [])

  return preferences
}

function datePartsInTimezone(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)

  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return {
    day: get('day'),
    month: get('month'),
    year: get('year'),
    hour: get('hour'),
    minute: get('minute'),
  }
}

/**
 * Formata uma data no formato e fuso escolhidos nas Preferências Gerais.
 * Aceita Date ou string ISO; retorna '' para valor ausente/inválido.
 */
export function formatDateWithPreferences(
  value: Date | string | null | undefined,
  preferences: DisplayPreferences = getCachedDisplayPreferences(),
): string {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const { day, month, year } = datePartsInTimezone(date, preferences.timezone)
  switch (preferences.dateFormat) {
    case 'MM/DD/YYYY':
      return `${month}/${day}/${year}`
    case 'YYYY-MM-DD':
      return `${year}-${month}-${day}`
    default:
      return `${day}/${month}/${year}`
  }
}

/** Data + hora (HH:mm) no fuso da clínica, ex.: "31/12/2026 às 14:30". */
export function formatDateTimeWithPreferences(
  value: Date | string | null | undefined,
  preferences: DisplayPreferences = getCachedDisplayPreferences(),
): string {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const { hour, minute } = datePartsInTimezone(date, preferences.timezone)
  return `${formatDateWithPreferences(date, preferences)} às ${hour}:${minute}`
}

/** Hora (HH:mm) no fuso da clínica. Retorna '' para valor ausente/inválido. */
export function formatTimeWithPreferences(
  value: Date | string | null | undefined,
  preferences: DisplayPreferences = getCachedDisplayPreferences(),
): string {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const { hour, minute } = datePartsInTimezone(date, preferences.timezone)
  return `${hour}:${minute}`
}

/** Chave do dia (YYYY-MM-DD) de uma data no fuso da clínica — para agrupar por dia. */
export function dateKeyInTimezone(
  value: Date | string,
  preferences: DisplayPreferences = getCachedDisplayPreferences(),
): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const { day, month, year } = datePartsInTimezone(date, preferences.timezone)
  return `${year}-${month}-${day}`
}

/** Hora (0-23) no fuso da clínica, para saudações e cortes do dia. */
export function hourInTimezone(
  value: Date,
  preferences: DisplayPreferences = getCachedDisplayPreferences(),
): number {
  return Number(datePartsInTimezone(value, preferences.timezone).hour)
}
