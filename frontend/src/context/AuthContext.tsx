/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api } from '../lib/api'
import {
  CLINIC_KEY,
  ORIGINAL_TOKEN_KEY,
  SESSION_EXPIRED_EVENT,
  TOKEN_KEY,
  USER_KEY,
  clearMainSession,
  decodeJwtPayload,
  isTokenUsable,
} from '../lib/session'

type User = {
  id?: string
  email: string
  name?: string
  role?: string
  clinicId?: string
  isImpersonating?: boolean
  /** Senha temporária (convite/reset): exige troca no primeiro acesso. */
  mustChangePassword?: boolean
}

type Clinic = {
  id?: string
  name: string
}

type AuthContextValue = {
  token: string | null
  user: User | null
  clinic: Clinic | null
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<User | null>
  register: (clinicName: string, email: string, password: string) => Promise<User | null>
  logout: () => void
  updateUser: (partial: Partial<User>) => void
  updateClinic: (partial: Partial<Clinic>) => void
  impersonate: (clinicId: string) => Promise<void>
  exitImpersonation: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function decodeUser(token: string): User | null {
  const decoded = decodeJwtPayload(token)

  if (!decoded?.email) {
    return null
  }

  return {
    id: decoded.sub,
    email: decoded.email,
    name: decoded.name,
    role: decoded.role,
    clinicId: decoded.clinicId,
    isImpersonating: decoded.isImpersonating,
    mustChangePassword: decoded.mustChangePassword,
  }
}

/**
 * Sessão guardada só vale com token ainda dentro da validade. Token expirado
 * ou ilegível é descartado na carga, em vez de fingir login até a API recusar.
 */
function readStoredSession(): { token: string | null; user: User | null; clinic: Clinic | null } {
  const storedToken = localStorage.getItem(TOKEN_KEY)

  if (!isTokenUsable(storedToken)) {
    if (storedToken) {
      clearMainSession()
    }
    return { token: null, user: null, clinic: null }
  }

  return {
    token: storedToken,
    user: readJson<User>(USER_KEY) ?? decodeUser(storedToken),
    clinic: readJson<Clinic>(CLINIC_KEY),
  }
}

function readJson<T>(key: string): T | null {
  const value = localStorage.getItem(key)

  if (!value) {
    return null
  }

  try {
    return JSON.parse(value) as T
  } catch {
    localStorage.removeItem(key)
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialSession] = useState(readStoredSession)
  const [token, setToken] = useState<string | null>(initialSession.token)
  const [user, setUser] = useState<User | null>(initialSession.user)
  const [clinic, setClinic] = useState<Clinic | null>(initialSession.clinic)

  // O interceptor da API avisa quando o backend recusa a sessão (401):
  // derrubar o estado faz a rota protegida redirecionar para o login.
  useEffect(() => {
    const onSessionExpired = () => {
      setToken(null)
      setUser(null)
      setClinic(null)
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired)
  }, [])

  const persistSession = useCallback(
    (nextToken: string, nextUser: User | null, nextClinic: Clinic | null) => {
      localStorage.setItem(TOKEN_KEY, nextToken)
      setToken(nextToken)

      if (nextUser) {
        localStorage.setItem(USER_KEY, JSON.stringify(nextUser))
        setUser(nextUser)
      }

      if (nextClinic) {
        localStorage.setItem(CLINIC_KEY, JSON.stringify(nextClinic))
        setClinic(nextClinic)
      }
    },
    [],
  )

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await api.post<{
        access_token: string
        user?: User
        clinic?: Clinic
      }>('/auth/login', {
        email,
        password,
      })
      const nextToken = response.data.access_token
      // A resposta pode trazer name/mustChangePassword que o JWT não tem;
      // contas demo (quick-login) não têm a flag e seguem direto.
      const decoded = decodeUser(nextToken)
      const nextUser = response.data.user
        ? { ...decoded, ...response.data.user }
        : decoded
      persistSession(nextToken, nextUser, response.data.clinic ?? null)
      return nextUser
    },
    [persistSession],
  )

  const register = useCallback(
    async (clinicName: string, email: string, password: string) => {
      const response = await api.post<{
        access_token: string
        user?: User
        clinic?: Clinic
      }>('/auth/register', {
        clinicName,
        email,
        password,
      })
      const nextToken = response.data.access_token
      const nextUser = response.data.user
        ? { ...decodeUser(nextToken), ...response.data.user }
        : decodeUser(nextToken)
      persistSession(
        nextToken,
        nextUser,
        response.data.clinic ?? { name: clinicName },
      )
      return nextUser
    },
    [persistSession],
  )

  const logout = useCallback(() => {
    clearMainSession()
    setToken(null)
    setUser(null)
    setClinic(null)
  }, [])

  const updateUser = useCallback((partial: Partial<User>) => {
    setUser((current) => {
      if (!current) return current
      const next = { ...current, ...partial }
      localStorage.setItem(USER_KEY, JSON.stringify(next))
      return next
    })
  }, [])

  const updateClinic = useCallback((partial: Partial<Clinic>) => {
    setClinic((current) => {
      const next = { ...(current ?? { name: '' }), ...partial }
      localStorage.setItem(CLINIC_KEY, JSON.stringify(next))
      return next
    })
  }, [])

  const impersonate = useCallback(
    async (clinicId: string) => {
      const response = await api.post<{ access_token: string }>('/auth/impersonate', {
        targetClinicId: clinicId,
        reason: 'Super Admin Access'
      })
      const nextToken = response.data.access_token
      if (token) localStorage.setItem(ORIGINAL_TOKEN_KEY, token)
      persistSession(nextToken, decodeUser(nextToken), null)
    },
    [persistSession, token],
  )

  const exitImpersonation = useCallback(() => {
    const originalToken = localStorage.getItem(ORIGINAL_TOKEN_KEY)
    if (isTokenUsable(originalToken)) {
      localStorage.removeItem(ORIGINAL_TOKEN_KEY)
      persistSession(originalToken, decodeUser(originalToken), null)
    } else {
      logout()
    }
  }, [persistSession, logout])

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      clinic,
      isAuthenticated: Boolean(token),
      login,
      register,
      logout,
      updateUser,
      updateClinic,
      impersonate,
      exitImpersonation,
    }),
    [clinic, login, logout, register, token, user, updateUser, updateClinic, impersonate, exitImpersonation],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }

  return context
}
