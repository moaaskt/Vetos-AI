import { useEffect, useState } from 'react'
import { loadPetPhoto } from '../lib/petPhoto'
import type { PetPhotoSource } from '../lib/petPhoto'

/**
 * Foto do animal com fallback elegante.
 *
 * A foto vem de stream autenticado (`GET /pets/:id/photo`), buscada como
 * blob com cache por petId + photoKey (ver lib/petPhoto). Sem foto (ou com
 * erro), mostra a inicial do nome em fundo sólido da paleta — sem emoji e
 * sem fundo pastel.
 */

const FALLBACK_SOLIDS = [
  'solid-primary',
  'solid-info',
  'solid-violet',
  'solid-success',
  'solid-neutral',
] as const

function fallbackSolid(name: string): string {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return FALLBACK_SOLIDS[hash % FALLBACK_SOLIDS.length]
}

type PetAvatarProps = {
  petId: string
  name: string
  photoKey?: string | null
  hasPhoto?: boolean
  /** Preview local imediato (ex.: logo após o upload), tem prioridade. */
  srcOverride?: string | null
  /** Stream da foto: sessão da clínica (padrão) ou sessão do tutor. */
  photoSource?: PetPhotoSource
  /** Tamanho e arredondamento, ex.: "h-11 w-11 rounded-lg". */
  className?: string
  /** Tamanho da inicial no fallback, ex.: "text-base". */
  textClassName?: string
}

export function PetAvatar({
  petId,
  name,
  photoKey,
  hasPhoto,
  srcOverride,
  photoSource = 'clinic',
  className = 'h-11 w-11 rounded-lg',
  textClassName = 'text-base',
}: PetAvatarProps) {
  // Fonte 'tutor': a API nunca devolve photoKey, só hasPhoto — buscar só
  // com hasPhoto true para não gerar 404 desnecessário. Fonte 'clinic'
  // mantém photoKey/hasPhoto como antes.
  const shouldFetch =
    !srcOverride &&
    (photoSource === 'tutor' ? hasPhoto === true : Boolean(photoKey) || hasPhoto === true)
  const fetchKey = shouldFetch
    ? `${petId}:${photoSource}:${photoSource === 'tutor' ? 'has-photo' : (photoKey ?? 'has-photo')}`
    : null
  const [loaded, setLoaded] = useState<{ key: string; url: string } | null>(null)

  useEffect(() => {
    if (!fetchKey) return
    let isMounted = true
    loadPetPhoto(petId, photoSource === 'tutor' ? undefined : photoKey, photoSource)
      .then((objectUrl) => {
        if (isMounted) setLoaded({ key: fetchKey, url: objectUrl })
      })
      .catch(() => {
        // Sem foto acessível: mantém o fallback com a inicial.
      })
    return () => {
      isMounted = false
    }
  }, [fetchKey, petId, photoKey, photoSource])

  const src = srcOverride ?? (loaded?.key === fetchKey ? loaded.url : null)
  if (src) {
    return (
      <img
        src={src}
        alt={`Foto de ${name}`}
        className={`${className} shrink-0 object-cover`}
        loading="lazy"
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      title={name}
      className={`${className} ${fallbackSolid(name)} flex shrink-0 items-center justify-center font-heading font-semibold ${textClassName}`}
    >
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}
