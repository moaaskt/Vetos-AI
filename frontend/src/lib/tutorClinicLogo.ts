import { tutorApi } from '../services/api/tutor'

/**
 * Cache das logos de clínica na área do tutor (stream autenticado via
 * blob + objectURL, GET /tutor/clinics/:clinicId/logo), por clinicId.
 * Listagem e hero compartilham a mesma busca; falha não é cacheada.
 */

type CacheEntry = {
  promise: Promise<string>
  objectUrl: string | null
}

const logoCache = new Map<string, CacheEntry>()

export function loadTutorClinicLogo(clinicId: string): Promise<string> {
  const cached = logoCache.get(clinicId)
  if (cached) return cached.promise

  const entry: CacheEntry = {
    objectUrl: null,
    promise: tutorApi
      .fetchClinicLogoObjectUrl(clinicId)
      .then((objectUrl) => {
        entry.objectUrl = objectUrl
        return objectUrl
      })
      .catch((error) => {
        // Não cacheia falha: uma próxima montagem pode tentar de novo.
        logoCache.delete(clinicId)
        throw error
      }),
  }
  logoCache.set(clinicId, entry)
  return entry.promise
}

/** Limpa o cache (logout do tutor: não vazar logo entre sessões). */
export function clearTutorClinicLogoCache(): void {
  for (const entry of logoCache.values()) {
    if (entry.objectUrl) URL.revokeObjectURL(entry.objectUrl)
  }
  logoCache.clear()
}
