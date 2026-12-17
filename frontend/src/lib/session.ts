export const TOKEN_KEY = 'vetos_token'
export const ORIGINAL_TOKEN_KEY = 'vetos_original_token'
export const USER_KEY = 'vetos_user'
export const CLINIC_KEY = 'vetos_clinic'

export const SESSION_EXPIRED_EVENT = 'vetos:session-expired'

export type JwtPayload = {
  sub?: string
  email?: string
  name?: string
  role?: string
  mustChangePassword?: boolean
  clinicId?: string
  isImpersonating?: boolean
  exp?: number
}

/** Decodifica o payload do JWT sem validar assinatura (quem valida é o backend). */
export function decodeJwtPayload(token: string): JwtPayload | null {
  const [, payload] = token.split('.')

  if (!payload) {
    return null
  }

  try {
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
    // atob devolve bytes Latin-1; reinterpretar como UTF-8 para acentos no payload.
    const binary = window.atob(padded)
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(bytes)) as JwtPayload
  } catch {
    return null
  }
}

/**
 * Token ausente, ilegível, sem `exp` ou com `exp` no passado conta como
 * sessão inválida — existir no localStorage não basta para estar logado.
 */
export function isTokenUsable(token: string | null): token is string {
  if (!token) {
    return false
  }

  const payload = decodeJwtPayload(token)

  if (!payload || typeof payload.exp !== 'number') {
    return false
  }

  return payload.exp * 1000 > Date.now()
}

/** Limpa só a sessão principal (clínica/super-admin); a do tutor é separada. */
export function clearMainSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(ORIGINAL_TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
  localStorage.removeItem(CLINIC_KEY)
}

/**
 * Sessão principal recusada pelo backend (401): limpa o armazenamento e
 * avisa o AuthProvider, que derruba o estado e deixa a rota protegida
 * redirecionar para o login — sem reload e sem loop.
 */
export function handleSessionExpired() {
  clearMainSession()
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
}

export const TUTOR_ACCESS_TOKEN_KEY = 'tutor_access_token'
export const TUTOR_REFRESH_TOKEN_KEY = 'tutor_refresh_token'
export const TUTOR_DATA_KEY = 'tutor_data'

export const TUTOR_SESSION_EXPIRED_EVENT = 'vetos:tutor-session-expired'

/** Limpa só a sessão do tutor; a sessão principal (clínica) não é tocada. */
export function clearTutorSession() {
  localStorage.removeItem(TUTOR_ACCESS_TOKEN_KEY)
  localStorage.removeItem(TUTOR_REFRESH_TOKEN_KEY)
  localStorage.removeItem(TUTOR_DATA_KEY)
}

/**
 * Sessão do tutor recusada pelo backend (401 sem refresh válido): limpa o
 * armazenamento e avisa o TutorAuthProvider, que derruba o estado e deixa
 * a rota protegida redirecionar para o login do tutor — sem reload/loop.
 */
export function handleTutorSessionExpired() {
  clearTutorSession()
  window.dispatchEvent(new Event(TUTOR_SESSION_EXPIRED_EVENT))
}
