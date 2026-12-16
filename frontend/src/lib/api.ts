import axios from 'axios'
import type { InternalAxiosRequestConfig } from 'axios'
import {
  TOKEN_KEY,
  TUTOR_ACCESS_TOKEN_KEY,
  TUTOR_DATA_KEY,
  TUTOR_REFRESH_TOKEN_KEY,
  handleSessionExpired,
  handleTutorSessionExpired,
} from './session'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
})

api.interceptors.request.use((config) => {
  const isTutorRequest = config.url?.startsWith('/tutor');
  const token = isTutorRequest
    ? localStorage.getItem(TUTOR_ACCESS_TOKEN_KEY)
    : localStorage.getItem(TOKEN_KEY);

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

type RetriableConfig = InternalAxiosRequestConfig & { _tutorRetried?: boolean }

export interface TutorSessionRefresh {
  accessToken: string
  refreshToken?: string
  tutor?: { id: string; publicId: string }
}

/**
 * Renovação da sessão do tutor (access token dura 15 min; refresh, 30 dias).
 *
 * Single-flight compartilhado entre o boot do TutorAuthProvider e o retry
 * 401 do interceptor abaixo: para um mesmo refreshToken só sai UMA chamada
 * a POST /tutor/auth/refresh, e a sessão rotacionada é persistida uma única
 * vez, aqui dentro. Sem isso, o StrictMode em dev (efeito de inicialização
 * rodando 2×) ou duas montagens mandavam o mesmo refreshToken duas vezes;
 * com a rotação do backend, a 2ª chamada levava 401 com o token já revogado
 * e o catch derrubava a sessão recém-gravada para o login.
 *
 * Entre abas, o Web Lock serializa a renovação: quem espera relê o
 * localStorage ao entrar e, se outra aba já rotacionou, reaproveita a
 * sessão gravada em vez de reenviar o token revogado. Sem Web Locks
 * (contexto inseguro/navegador antigo), vale o single-flight da página.
 */
const TUTOR_REFRESH_LOCK = 'vetos:tutor-refresh'

let tutorRefreshInFlight: {
  refreshToken: string
  promise: Promise<TutorSessionRefresh>
} | null = null

function readStoredTutorData(): TutorSessionRefresh['tutor'] {
  try {
    const stored = localStorage.getItem(TUTOR_DATA_KEY)
    return stored ? (JSON.parse(stored) as TutorSessionRefresh['tutor']) : undefined
  } catch {
    return undefined
  }
}

async function requestTutorRefresh(refreshToken: string): Promise<TutorSessionRefresh> {
  const response = await api.post('/tutor/auth/refresh', { refreshToken })
  const { accessToken, refreshToken: newRefreshToken, tutor } = response.data

  // Só persiste se a sessão armazenada ainda é a que originou o refresh:
  // login/logout concorrente (outra aba, novo login) não pode ser
  // sobrescrito por uma resposta atrasada desta renovação.
  if (localStorage.getItem(TUTOR_REFRESH_TOKEN_KEY) === refreshToken) {
    localStorage.setItem(TUTOR_ACCESS_TOKEN_KEY, accessToken)
    if (newRefreshToken) {
      localStorage.setItem(TUTOR_REFRESH_TOKEN_KEY, newRefreshToken)
    }
    if (tutor) {
      localStorage.setItem(TUTOR_DATA_KEY, JSON.stringify(tutor))
    }
  }

  return { accessToken, refreshToken: newRefreshToken, tutor }
}

export function refreshTutorSession(): Promise<TutorSessionRefresh> {
  const refreshToken = localStorage.getItem(TUTOR_REFRESH_TOKEN_KEY)
  if (!refreshToken) {
    return Promise.reject(new Error('Sem refresh token do tutor para renovar a sessão.'))
  }

  if (tutorRefreshInFlight?.refreshToken === refreshToken) {
    return tutorRefreshInFlight.promise
  }

  const entry: { refreshToken: string; promise: Promise<TutorSessionRefresh> } = {
    refreshToken,
    promise: (async () => {
      if (typeof navigator !== 'undefined' && navigator.locks?.request) {
        return navigator.locks.request(TUTOR_REFRESH_LOCK, async () => {
          const currentRefreshToken = localStorage.getItem(TUTOR_REFRESH_TOKEN_KEY)
          if (currentRefreshToken !== refreshToken) {
            // Outra aba renovou (ou trocou/encerrou a sessão) enquanto esta
            // esperava o lock: nunca reenviar o token já revogado.
            const currentAccessToken = localStorage.getItem(TUTOR_ACCESS_TOKEN_KEY)
            if (currentRefreshToken && currentAccessToken) {
              return {
                accessToken: currentAccessToken,
                refreshToken: currentRefreshToken,
                tutor: readStoredTutorData(),
              }
            }
            if (!currentRefreshToken) {
              throw new Error('Sessão do tutor encerrada durante a renovação.')
            }
            return requestTutorRefresh(currentRefreshToken)
          }
          return requestTutorRefresh(refreshToken)
        })
      }
      return requestTutorRefresh(refreshToken)
    })().finally(() => {
      if (tutorRefreshInFlight === entry) {
        tutorRefreshInFlight = null
      }
    }),
  }

  tutorRefreshInFlight = entry
  return entry.promise
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status
    const config = error?.config as RetriableConfig | undefined
    const url: string = config?.url ?? ''
    // Sessão principal: as chamadas de login/registro retornam 401 por
    // credencial errada, não por expiração.
    const isMainSessionRequest = !url.startsWith('/tutor') && !url.startsWith('/auth/')

    if (status === 401 && isMainSessionRequest && localStorage.getItem(TOKEN_KEY)) {
      handleSessionExpired()
    }

    // Sessão do tutor: 401 fora das rotas de autenticação significa access
    // token vencido/recusado. Tenta renovar uma vez e repetir a chamada;
    // sem refresh válido, limpa só a sessão do tutor e volta ao login dele
    // (a sessão principal não é tocada).
    const isTutorDataRequest = url.startsWith('/tutor/') && !url.startsWith('/tutor/auth/')
    if (status === 401 && isTutorDataRequest && config && !config._tutorRetried) {
      const refreshToken = localStorage.getItem(TUTOR_REFRESH_TOKEN_KEY)
      if (refreshToken) {
        try {
          const { accessToken } = await refreshTutorSession()
          config._tutorRetried = true
          config.headers.Authorization = `Bearer ${accessToken}`
          return api.request(config)
        } catch {
          // Só derruba se a sessão armazenada ainda é a que falhou (ou já
          // foi limpa por uma chamada irmã); um login novo feito durante a
          // renovação não pode ser apagado por este 401 atrasado.
          const currentRefreshToken = localStorage.getItem(TUTOR_REFRESH_TOKEN_KEY)
          if (currentRefreshToken === refreshToken || currentRefreshToken === null) {
            handleTutorSessionExpired()
          }
        }
      } else if (localStorage.getItem(TUTOR_ACCESS_TOKEN_KEY)) {
        handleTutorSessionExpired()
      }
    }

    return Promise.reject(error)
  },
)

export type DashboardStats = {
  totalClients: number
  totalPets: number
  totalAppointments: number
}

export type Client = {
  id: string
  name: string
  email?: string | null
  phone?: string | null
  createdAt?: string

  // Novos campos estruturados
  cpf?: string | null
  rg?: string | null
  birthDate?: string | null
  whatsapp?: string | null
  emailAlt?: string | null
  emergencyName?: string | null
  emergencyPhone?: string | null
  postalCode?: string | null
  street?: string | null
  number?: string | null
  complement?: string | null
  neighborhood?: string | null
  city?: string | null
  state?: string | null
}

export type Allergy = {
  id: string
  name: string
  petId: string
  createdAt?: string
}

export type ClinicalRecordType = 'NOTE' | 'PROCEDURE'

export type ClinicalRecord = {
  id: string
  type: ClinicalRecordType
  title?: string | null
  content: string
  date: string
  petId: string
}

export type WeightRecord = {
  id: string
  weight: number
  date: string
  petId: string
}

export type VaccineProtocolDose = {
  id: string
  protocolId: string
  vaccineName: string
  doseOrder: number
  intervalDays: number
}

export type VaccineRecord = {
  id: string
  name: string
  date: string
  nextDoseDate?: string | null
  status?: 'APPLIED' | 'SCHEDULED'
  lotNumber?: string | null
  manufacturer?: string | null
  appliedById?: string | null
  notes?: string | null
  petId: string
  protocolId?: string | null
  protocolDoseId?: string | null
  protocolDose?: VaccineProtocolDose | null
}

export type Pet = {
  id: string
  name: string
  species: string
  photoKey?: string | null
  hasPhoto?: boolean
  breed?: string | null
  age?: number | null
  clientId: string
  client?: Client
  appointments?: Appointment[]
  allergies?: Allergy[]
  clinicalRecords?: ClinicalRecord[]
  weightRecords?: WeightRecord[]
  vaccineRecords?: VaccineRecord[]
  clinicalAttachments?: ClinicalAttachment[]
  prescriptions?: Prescription[]
  consentTerms?: ConsentTerm[]
}

export type AppointmentStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED'

export type Appointment = {
  id: string
  scheduledAt: string
  date?: string
  reason?: string | null
  status: AppointmentStatus
  petId: string
  clientId: string
  pet?: Pet
  client?: Client
}

export type CreateAppointmentPayload = {
  scheduledAt: string
  petId: string
  clientId: string
  reason?: string
  status?: AppointmentStatus
}

export type DashboardActivity = {
  id: string
  type: 'client' | 'pet' | 'appointment' | 'clinicalRecord' | 'allergy' | 'vaccine' | 'weightRecord'
  text: string
  date: string
}

export type AnalyticsOverview = {
  appointmentsToday: number
  appointmentsThisWeek: number
  appointmentsByStatus: {
    SCHEDULED: number
    COMPLETED: number
    CANCELLED: number
  }
  totalClients: number
  totalPets: number
  upcomingVaccinesNext7Days: number
  inactiveClients90Days: number
  notificationsLast7Days: {
    sent: number
    failed: number
    byChannel: {
      EMAIL: number
      WHATSAPP: number
    }
  }
}

export type AnalyticsTrends = {
  appointmentsTrend: { date: string; count: number }[]
  notificationsTrend: { date: string; sent: number; failed: number }[]
  notificationsByChannel: {
    EMAIL: number
    WHATSAPP: number
  }
  upcomingVaccinesList: (VaccineRecord & {
    pet: Pet & {
      client: Client
    }
  })[]
  inactiveClientsList: {
    id: string
    name: string
    email?: string | null
    phone?: string | null
    lastActiveDate: string
    hasAppointments: boolean
  }[]
}

export type ClinicalAttachment = {
  id: string
  clinicId: string
  petId: string
  clinicalRecordId?: string | null
  originalFileName: string
  storedFileName: string
  mimeType: string
  fileSize: number
  storagePath: string
  uploadedById?: string | null
  notes?: string | null
  createdAt?: string
}

export type DocumentStatus = 'DRAFT' | 'SIGNED'

export type Prescription = {
  id: string
  medicamento: string
  dosagem: string
  frequencia: string
  duracao: string
  viaAdministracao: string
  observacoes?: string | null
  status: DocumentStatus
  documentHash?: string | null
  signedAt?: string | null
  verificationUrl?: string | null
  verificationQrCode?: string | null
  lastSharedAt?: string | null
  petId: string
  clinicId: string
  clinicalRecordId?: string | null
  appointmentId?: string | null
  createdAt?: string
  updatedAt?: string
}

export type ConsentTemplate = {
  id: string
  clinicId: string
  name: string
  procedureType: string
  baseText: string
  isActive: boolean
  createdAt?: string
  updatedAt?: string
}

export type ConsentTerm = {
  id: string
  petId: string
  clinicId: string
  appointmentId?: string | null
  consentTemplateId?: string | null
  finalText: string
  status: DocumentStatus
  documentHash?: string | null
  signedAt?: string | null
  verificationUrl?: string | null
  verificationQrCode?: string | null
  lastSharedAt?: string | null
  tutorSigned?: boolean
  tutorSignedAt?: string | null
  tutorSignatureName?: string | null
  tutorSignatureCpf?: string | null
  tutorSignatureIp?: string | null
  tutorSignatureUserAgent?: string | null
  createdAt?: string
  updatedAt?: string
}

export type DiagnosticHypothesis = {
  name: string
  cidV: string
  probability: 'ALTA' | 'MEDIA' | 'BAIXA'
  justification: string
}

export type RecommendedExam = {
  name: string
  priority: 'ESSENCIAL' | 'COMPLEMENTAR'
  reason: string
}

export type ClinicalCopilotSuggestion = {
  success: boolean
  source: 'GROQ_AI' | 'FALLBACK'
  summary: string
  urgencyLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  differentialDiagnoses: DiagnosticHypothesis[]
  recommendedExams: RecommendedExam[]
  riskAlerts: string[]
  suggestedConduct: string[]
}

export type NoShowRiskEvaluation = {
  score: number
  level: 'LOW' | 'MEDIUM' | 'HIGH'
  explanation: string
  recommendation: string
  stats: {
    totalPastAppointments: number
    noShowCount: number
    cancelledCount: number
    completedCount: number
    absenceRatePercentage: number
  }
}

export type ReengagementCandidate = {
  clientId: string
  clientName: string
  phone: string | null
  whatsapp: string | null
  email: string | null
  petId: string
  petName: string
  species: string
  breed: string | null
  daysInactive: number
  lastVisitDate: string
}

export type ReengagementBatchResult = {
  clinicId: string
  processedCount: number
  enqueuedCount: number
  skippedQuotaCount: number
  errors: string[]
}

export const aiApi = {
  async suggestCopilot(
    petId: string,
    symptoms: string,
    additionalNotes?: string,
  ): Promise<ClinicalCopilotSuggestion> {
    const res = await api.post<ClinicalCopilotSuggestion>(
      '/ai/clinical-copilot/suggest',
      {
        petId,
        symptoms,
        additionalNotes,
      },
    )
    return res.data
  },

  async getNoShowRisk(appointmentId: string): Promise<NoShowRiskEvaluation> {
    const res = await api.get<NoShowRiskEvaluation>(
      `/ai/no-show-risk/${appointmentId}`,
    )
    return res.data
  },

  async getReengagementCandidates(
    limit = 20,
  ): Promise<ReengagementCandidate[]> {
    const res = await api.get<ReengagementCandidate[]>(
      '/ai/reengagement/candidates',
      {
        params: { limit },
      },
    )
    return res.data
  },

  async triggerReengagementBatch(
    limit = 10,
  ): Promise<ReengagementBatchResult> {
    const res = await api.post<ReengagementBatchResult>(
      '/ai/reengagement/trigger-batch',
      null,
      {
        params: { limit },
      },
    )
    return res.data
  },
}





/** Mensagem de erro da API (Nest pode devolver string ou lista) com fallback. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const message = (error as { response?: { data?: { message?: unknown } } })?.response?.data
    ?.message
  if (typeof message === 'string' && message.trim()) return message
  if (Array.isArray(message)) {
    const joined = message.filter((item) => typeof item === 'string').join(' ')
    if (joined.trim()) return joined
  }
  return fallback
}
