import { api } from '../lib/api'
import type { DateFormatPreference } from '../lib/datePreferences'

/**
 * Contrato das Configurações + foto do animal (frente de backend paralela).
 *
 * Os normalizadores abaixo toleram variações razoáveis de shape
 * (resposta "embrulhada" em { profile }/{ members }, openingHours como
 * objeto ou lista, reminderPreferences com chaves alternativas) para a
 * integração não quebrar por detalhe de nomenclatura. Ao salvar, o shape
 * original é preservado sempre que ele foi reconhecido.
 */

// ─── Erros ────────────────────────────────────────────────────────────────────

/** Mensagem de erro da API em pt-BR (a mensagem do backend tem prioridade). */
export function extractApiErrorMessage(error: unknown, fallback: string): string {
  const response = (error as { response?: { status?: number; data?: unknown } })?.response
  const data = response?.data as { message?: unknown } | undefined

  if (typeof data?.message === 'string' && data.message.trim()) {
    return data.message
  }
  if (Array.isArray(data?.message) && data.message.length > 0) {
    return data.message.filter((item) => typeof item === 'string').join(' ')
  }
  if (response?.status === 403) {
    return 'Você não tem permissão para fazer esta alteração.'
  }
  if (response?.status === 404) {
    return 'Este recurso ainda não está disponível no servidor.'
  }
  if (!response) {
    return 'Sem conexão com o servidor. Verifique sua internet e tente novamente.'
  }
  return fallback
}

// ─── Imagens (logo e foto do animal) ─────────────────────────────────────────

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** Retorna a mensagem de erro em pt-BR, ou null se o arquivo é válido. */
export function validateImageFile(file: File): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return 'Formato não aceito. Envie uma imagem JPEG, PNG ou WebP.'
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Imagem muito pesada. O limite é de 5 MB.'
  }
  return null
}

function imageFormData(file: File): FormData {
  const formData = new FormData()
  formData.append('file', file)
  return formData
}

type UploadOptions = {
  onProgress?: (percent: number) => void
}

function uploadConfig(options?: UploadOptions) {
  return {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (event: { loaded: number; total?: number }) => {
      if (event.total && options?.onProgress) {
        options.onProgress(Math.round((event.loaded * 100) / event.total))
      }
    },
  }
}

// ─── Horários de funcionamento ───────────────────────────────────────────────

export type DayKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday'

export const DAY_KEYS: DayKey[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
]

export const DAY_LABELS: Record<DayKey, string> = {
  monday: 'Segunda-feira',
  tuesday: 'Terça-feira',
  wednesday: 'Quarta-feira',
  thursday: 'Quinta-feira',
  friday: 'Sexta-feira',
  saturday: 'Sábado',
  sunday: 'Domingo',
}

export type DayHours = {
  open: boolean
  opensAt: string
  closesAt: string
}

export type OpeningHours = Record<DayKey, DayHours>

export function defaultOpeningHours(): OpeningHours {
  const weekday: DayHours = { open: true, opensAt: '08:00', closesAt: '18:00' }
  return {
    monday: { ...weekday },
    tuesday: { ...weekday },
    wednesday: { ...weekday },
    thursday: { ...weekday },
    friday: { ...weekday },
    saturday: { open: true, opensAt: '08:00', closesAt: '12:00' },
    sunday: { open: false, opensAt: '08:00', closesAt: '12:00' },
  }
}

const DAY_ALIASES: Record<string, DayKey> = {
  monday: 'monday', mon: 'monday', segunda: 'monday', seg: 'monday', '1': 'monday',
  tuesday: 'tuesday', tue: 'tuesday', terca: 'tuesday', 'terça': 'tuesday', ter: 'tuesday', '2': 'tuesday',
  wednesday: 'wednesday', wed: 'wednesday', quarta: 'wednesday', qua: 'wednesday', '3': 'wednesday',
  thursday: 'thursday', thu: 'thursday', quinta: 'thursday', qui: 'thursday', '4': 'thursday',
  friday: 'friday', fri: 'friday', sexta: 'friday', sex: 'friday', '5': 'friday',
  saturday: 'saturday', sat: 'saturday', sabado: 'saturday', 'sábado': 'saturday', sab: 'saturday', '6': 'saturday',
  sunday: 'sunday', sun: 'sunday', domingo: 'sunday', dom: 'sunday', '0': 'sunday', '7': 'sunday',
}

function normalizeTime(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback
  const match = value.trim().match(/^(\d{1,2}):(\d{2})/)
  if (!match) return fallback
  return `${match[1].padStart(2, '0')}:${match[2]}`
}

function normalizeDayHours(raw: unknown, fallback: DayHours): DayHours {
  if (raw === null || raw === undefined) return { ...fallback, open: false }
  if (typeof raw === 'boolean') return { ...fallback, open: raw }
  if (typeof raw === 'string') {
    const [opensAt, closesAt] = raw.split('-').map((part) => part.trim())
    return {
      open: Boolean(opensAt && closesAt),
      opensAt: normalizeTime(opensAt, fallback.opensAt),
      closesAt: normalizeTime(closesAt, fallback.closesAt),
    }
  }
  const source = raw as Record<string, unknown>
  // `open` pode ser booleano ou o horário de abertura ("08:00").
  const openFlag = source.open ?? source.isOpen ?? source.enabled ?? source.aberto
  const opensAtRaw =
    typeof source.open === 'string' ? source.open : source.opensAt ?? source.openTime ?? source.start ?? source.from ?? source.abre
  const closesAtRaw =
    typeof source.close === 'string' ? source.close : source.closesAt ?? source.closeTime ?? source.end ?? source.to ?? source.fecha
  return {
    open: typeof openFlag === 'boolean' ? openFlag : true,
    opensAt: normalizeTime(opensAtRaw, fallback.opensAt),
    closesAt: normalizeTime(closesAtRaw, fallback.closesAt),
  }
}

/** Aceita objeto por dia (EN/PT/abreviação) ou lista de dias. */
export function normalizeOpeningHours(raw: unknown): OpeningHours {
  const result = defaultOpeningHours()
  if (!raw) return result

  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (!entry || typeof entry !== 'object') continue
      const source = entry as Record<string, unknown>
      const dayRaw = source.day ?? source.dayOfWeek ?? source.weekday ?? source.dia
      const key = DAY_ALIASES[String(dayRaw).toLowerCase()]
      if (key) result[key] = normalizeDayHours(source, result[key])
    }
    return result
  }

  if (typeof raw === 'object') {
    for (const [rawKey, value] of Object.entries(raw as Record<string, unknown>)) {
      const key = DAY_ALIASES[rawKey.toLowerCase()]
      if (key) result[key] = normalizeDayHours(value, result[key])
    }
  }
  return result
}

/** Serializa de volta no mesmo formato (objeto ou lista) recebido. */
export function serializeOpeningHours(raw: unknown, hours: OpeningHours): unknown {
  if (Array.isArray(raw)) {
    return DAY_KEYS.map((day) => ({ day, ...hours[day] }))
  }
  return Object.fromEntries(DAY_KEYS.map((day) => [day, { ...hours[day] }]))
}

// ─── Lembretes ────────────────────────────────────────────────────────────────

export type ReminderPreferences = Record<string, unknown>

export type ReminderUiState = {
  enabled: boolean
  email: boolean
  whatsapp: boolean
  /** Antecedências do lembrete de consulta, em horas. */
  appointmentAdvanceHours: number[]
  /** Antecedência do lembrete de vacina, em dias. */
  vaccineAdvanceDays: number
}

export const DEFAULT_REMINDER_STATE: ReminderUiState = {
  enabled: true,
  email: true,
  whatsapp: false,
  appointmentAdvanceHours: [24],
  vaccineAdvanceDays: 7,
}

const ADVANCE_HOURS_KEYS = [
  'appointmentAdvanceHours',
  'advanceHours',
  'reminderAdvanceHours',
  'appointmentReminderHours',
  'advanceNoticeHours',
  'hoursBefore',
]
const VACCINE_DAYS_KEYS = ['vaccineAdvanceDays', 'vaccineReminderDays', 'daysBeforeVaccine']

function firstPresentKey(source: ReminderPreferences, keys: string[]): string | undefined {
  return keys.find((key) => source[key] !== undefined)
}

function toNumberArray(value: unknown): number[] | null {
  if (typeof value === 'number' && Number.isFinite(value)) return [value]
  if (Array.isArray(value)) {
    const numbers = value.filter((item): item is number => typeof item === 'number')
    return numbers.length > 0 ? numbers : null
  }
  return null
}

export function parseReminderPreferences(raw: unknown): ReminderUiState {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_REMINDER_STATE }
  const source = raw as ReminderPreferences
  const state = { ...DEFAULT_REMINDER_STATE }

  const enabled = source.enabled ?? source.remindersEnabled ?? source.isEnabled
  if (typeof enabled === 'boolean') state.enabled = enabled

  const channels = source.channels ?? source.defaultChannels
  if (Array.isArray(channels)) {
    const normalized = channels.map((channel) => String(channel).toUpperCase())
    state.email = normalized.includes('EMAIL')
    state.whatsapp = normalized.includes('WHATSAPP')
  }
  const emailFlag = source.emailEnabled ?? source.email
  if (typeof emailFlag === 'boolean') state.email = emailFlag
  const whatsappFlag = source.whatsappEnabled ?? source.whatsapp
  if (typeof whatsappFlag === 'boolean') state.whatsapp = whatsappFlag

  const advanceKey = firstPresentKey(source, ADVANCE_HOURS_KEYS)
  if (advanceKey) {
    const hours = toNumberArray(source[advanceKey])
    if (hours) state.appointmentAdvanceHours = hours
  }
  const vaccineKey = firstPresentKey(source, VACCINE_DAYS_KEYS)
  if (vaccineKey && typeof source[vaccineKey] === 'number') {
    state.vaccineAdvanceDays = source[vaccineKey] as number
  }
  return state
}

/** Mescla o estado da UI de volta no objeto original, preservando chaves. */
export function serializeReminderPreferences(
  raw: unknown,
  state: ReminderUiState,
): ReminderPreferences {
  const source: ReminderPreferences =
    raw && typeof raw === 'object' ? { ...(raw as ReminderPreferences) } : {}

  if ('remindersEnabled' in source) source.remindersEnabled = state.enabled
  else if ('isEnabled' in source) source.isEnabled = state.enabled
  else source.enabled = state.enabled

  const channels = [
    ...(state.email ? ['EMAIL'] : []),
    ...(state.whatsapp ? ['WHATSAPP'] : []),
  ]
  if ('defaultChannels' in source && !('channels' in source)) source.defaultChannels = channels
  else source.channels = channels
  if ('emailEnabled' in source) source.emailEnabled = state.email
  if ('whatsappEnabled' in source) source.whatsappEnabled = state.whatsapp

  const advanceKey = firstPresentKey(source, ADVANCE_HOURS_KEYS) ?? 'appointmentAdvanceHours'
  // Preserva o formato original: número único continua número único.
  source[advanceKey] = Array.isArray(source[advanceKey])
    ? state.appointmentAdvanceHours
    : (state.appointmentAdvanceHours[0] ?? 24)

  const vaccineKey = firstPresentKey(source, VACCINE_DAYS_KEYS) ?? 'vaccineAdvanceDays'
  source[vaccineKey] = state.vaccineAdvanceDays

  return source
}

// ─── Perfil da clínica ────────────────────────────────────────────────────────

export type ClinicProfile = {
  id?: string
  name: string
  email?: string | null
  phone?: string | null
  website?: string | null
  address?: string | null
  postalCode?: string | null
  street?: string | null
  number?: string | null
  complement?: string | null
  neighborhood?: string | null
  city?: string | null
  state?: string | null
  openingHours?: unknown
  logoKey?: string | null
  hasLogo?: boolean
  timezone?: string | null
  dateFormat?: string | null
  reminderPreferences?: ReminderPreferences | null
  [key: string]: unknown
}

export type ClinicProfilePatch = Partial<
  Pick<
    ClinicProfile,
    | 'name'
    | 'email'
    | 'phone'
    | 'website'
    | 'address'
    | 'postalCode'
    | 'street'
    | 'number'
    | 'complement'
    | 'neighborhood'
    | 'city'
    | 'state'
  >
> & { openingHours?: unknown }

function unwrap<T>(data: unknown, keys: string[]): T {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const source = data as Record<string, unknown>
    for (const key of keys) {
      const value = source[key]
      if (value && typeof value === 'object') return value as T
    }
  }
  return data as T
}

export const settingsApi = {
  async getProfile(): Promise<ClinicProfile> {
    const response = await api.get('/settings/profile')
    return unwrap<ClinicProfile>(response.data, ['profile', 'clinic'])
  },

  async updateProfile(patch: ClinicProfilePatch): Promise<ClinicProfile> {
    const response = await api.patch('/settings/profile', patch)
    return unwrap<ClinicProfile>(response.data, ['profile', 'clinic'])
  },

  async uploadLogo(file: File, options?: UploadOptions): Promise<ClinicProfile> {
    const response = await api.post('/settings/profile/logo', imageFormData(file), uploadConfig(options))
    return unwrap<ClinicProfile>(response.data, ['profile', 'clinic'])
  },

  /** Stream autenticado da logo: busca como blob e devolve objectURL. */
  async fetchLogoObjectUrl(): Promise<string> {
    const response = await api.get('/settings/profile/logo', { responseType: 'blob' })
    return URL.createObjectURL(response.data as Blob)
  },

  async deleteLogo(): Promise<void> {
    await api.delete('/settings/profile/logo')
  },

  // ─── Equipe ──────────────────────────────────────────────────────────────

  async getTeam(): Promise<TeamMember[]> {
    const response = await api.get('/settings/team')
    const data = response.data as unknown
    if (Array.isArray(data)) return data as TeamMember[]
    const source = (data ?? {}) as Record<string, unknown>
    for (const key of ['members', 'team', 'users', 'data']) {
      if (Array.isArray(source[key])) return source[key] as TeamMember[]
    }
    return []
  },

  async inviteMember(payload: {
    name: string
    email: string
    role: TeamRole
  }): Promise<{ member: TeamMember | null; temporaryPassword: string | null }> {
    const response = await api.post('/settings/team/invite', payload)
    return extractMemberAndPassword(response.data)
  },

  async updateMember(
    memberId: string,
    patch: { role?: TeamRole; isActive?: boolean; name?: string },
  ): Promise<TeamMember | null> {
    const response = await api.patch(`/settings/team/${memberId}`, patch)
    return extractMemberAndPassword(response.data).member
  },

  async resetMemberPassword(
    memberId: string,
  ): Promise<{ member: TeamMember | null; temporaryPassword: string | null }> {
    const response = await api.post(`/settings/team/${memberId}/reset-password`)
    return extractMemberAndPassword(response.data)
  },

  // ─── Preferências ────────────────────────────────────────────────────────

  async getPreferences(): Promise<ClinicPreferences> {
    const response = await api.get('/settings/preferences')
    return unwrap<ClinicPreferences>(response.data, ['preferences', 'profile', 'clinic'])
  },

  async updatePreferences(patch: ClinicPreferencesPatch): Promise<ClinicPreferences> {
    const response = await api.patch('/settings/preferences', patch)
    return unwrap<ClinicPreferences>(response.data, ['preferences', 'profile', 'clinic'])
  },

  // ─── Senha do usuário logado ─────────────────────────────────────────────

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await api.patch('/auth/change-password', { currentPassword, newPassword })
  },
}

export type TeamRole = 'ADMIN' | 'STAFF'

export type TeamMember = {
  id: string
  name?: string | null
  email: string
  role: string
  isActive?: boolean
  createdAt?: string
  [key: string]: unknown
}

function extractMemberAndPassword(data: unknown): {
  member: TeamMember | null
  temporaryPassword: string | null
} {
  if (!data || typeof data !== 'object') return { member: null, temporaryPassword: null }
  const source = data as Record<string, unknown>
  const password =
    source.temporaryPassword ?? source.tempPassword ?? source.temporary_password
  const memberRaw = source.member ?? source.user ?? (source.id ? source : null)
  return {
    member: (memberRaw as TeamMember | null) ?? null,
    temporaryPassword: typeof password === 'string' ? password : null,
  }
}

export type ClinicPreferences = {
  timezone?: string | null
  dateFormat?: DateFormatPreference | string | null
  reminderPreferences?: ReminderPreferences | null
  [key: string]: unknown
}

export type ClinicPreferencesPatch = {
  timezone?: string
  dateFormat?: DateFormatPreference
  reminderPreferences?: ReminderPreferences
}

// ─── Foto do animal ───────────────────────────────────────────────────────────

export const petPhotoApi = {
  async upload(petId: string, file: File, options?: UploadOptions): Promise<unknown> {
    const response = await api.post(`/pets/${petId}/photo`, imageFormData(file), uploadConfig(options))
    return response.data
  },

  /** Stream autenticado da foto: busca como blob e devolve objectURL. */
  async fetchObjectUrl(petId: string): Promise<string> {
    const response = await api.get(`/pets/${petId}/photo`, { responseType: 'blob' })
    return URL.createObjectURL(response.data as Blob)
  },

  async remove(petId: string): Promise<void> {
    await api.delete(`/pets/${petId}/photo`)
  },
}
