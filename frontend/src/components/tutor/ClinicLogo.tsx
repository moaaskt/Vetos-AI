import { useEffect, useState } from 'react';
import { loadTutorClinicLogo } from '../../lib/tutorClinicLogo';

/**
 * Logo da clínica na área do tutor, com fallback sólido (inicial do nome).
 * Só busca o stream quando hasLogo — sem logo, nenhum 404 desnecessário.
 * A imagem usa object-contain sobre fundo de card para logos com
 * transparência não deformarem.
 */

interface ClinicLogoProps {
  clinicId: string;
  name: string;
  hasLogo: boolean;
  /** Tamanho e arredondamento, ex.: "h-7 w-7 rounded-md". */
  className?: string;
  /** Tamanho da inicial no fallback, ex.: "text-xs". */
  textClassName?: string;
}

export function ClinicLogo({
  clinicId,
  name,
  hasLogo,
  className = 'h-7 w-7 rounded-md',
  textClassName = 'text-xs',
}: ClinicLogoProps) {
  const fetchKey = hasLogo ? clinicId : null;
  const [loaded, setLoaded] = useState<{ key: string; url: string } | null>(null);

  useEffect(() => {
    if (!fetchKey) return;
    let isMounted = true;
    loadTutorClinicLogo(fetchKey)
      .then((objectUrl) => {
        if (isMounted) setLoaded({ key: fetchKey, url: objectUrl });
      })
      .catch(() => {
        // Sem logo acessível: mantém o fallback com a inicial.
      });
    return () => {
      isMounted = false;
    };
  }, [fetchKey]);

  if (fetchKey && loaded?.key === fetchKey) {
    return (
      <img
        src={loaded.url}
        alt={`Logo de ${name}`}
        className={`${className} shrink-0 border border-border bg-card object-contain`}
        loading="lazy"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      title={name}
      className={`${className} solid-primary flex shrink-0 items-center justify-center font-heading font-semibold ${textClassName}`}
    >
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}
