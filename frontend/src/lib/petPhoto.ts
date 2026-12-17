import { petPhotoApi } from '../api/settings'
import { tutorApi } from '../services/api/tutor'

/**
 * Cache das fotos dos animais (stream autenticado via blob + objectURL),
 * por petId + photoKey. Listagens não refazem a chamada a cada render;
 * trocar a foto (photoKey nova ou invalidação explícita) busca a nova.
 *
 * `source` separa os dois streams: 'clinic' usa a sessão principal
 * (`GET /pets/:id/photo`); 'tutor' usa a sessão do tutor
 * (`GET /tutor/pets/:id/photo`) — um não pode vazar para o outro.
 */
export type PetPhotoSource = 'clinic' | 'tutor'

type CacheEntry = {
  promise: Promise<string>
  objectUrl: string | null
}

const photoCache = new Map<string, CacheEntry>()

function cacheKey(petId: string, photoKey?: string | null, source: PetPhotoSource = 'clinic'): string {
  return `${petId}:${source}:${photoKey ?? 'has-photo'}`
}

export function loadPetPhoto(
  petId: string,
  photoKey?: string | null,
  source: PetPhotoSource = 'clinic',
): Promise<string> {
  const key = cacheKey(petId, photoKey, source)
  const cached = photoCache.get(key)
  if (cached) return cached.promise

  const fetchObjectUrl =
    source === 'tutor' ? tutorApi.fetchPetPhotoObjectUrl : petPhotoApi.fetchObjectUrl

  const entry: CacheEntry = {
    objectUrl: null,
    promise: fetchObjectUrl(petId)
      .then((objectUrl) => {
        entry.objectUrl = objectUrl
        return objectUrl
      })
      .catch((error) => {
        // Não cacheia falha: uma próxima montagem pode tentar de novo.
        photoCache.delete(key)
        throw error
      }),
  }
  photoCache.set(key, entry)
  return entry.promise
}

/** Limpa o cache de um animal (após subir/trocar/remover a foto). */
export function invalidatePetPhotoCache(petId: string): void {
  for (const [key, entry] of photoCache) {
    if (key.startsWith(`${petId}:`)) {
      if (entry.objectUrl) URL.revokeObjectURL(entry.objectUrl)
      photoCache.delete(key)
    }
  }
}
