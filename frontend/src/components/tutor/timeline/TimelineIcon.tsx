import { cn } from '../../../lib/utils';

// ─── Semantic tone tokens ────────────────────────────────────────────────────
// Tint translúcido + texto escuro no claro / claro no dark (legível nos dois temas).
// Hue references are aligned with the DESIGN.md OKLCH palette.
const toneStyles: Record<string, { bg: string; text: string }> = {
  blue:    { bg: 'bg-blue-500/10',    text: 'text-blue-700 dark:text-blue-300'    },
  green:   { bg: 'bg-emerald-500/10', text: 'text-emerald-700 dark:text-emerald-300' },
  amber:   { bg: 'bg-amber-500/10',   text: 'text-amber-700 dark:text-amber-300'   },
  red:     { bg: 'bg-rose-500/10',     text: 'text-rose-700 dark:text-rose-300'     },
  purple:  { bg: 'bg-violet-500/10',  text: 'text-violet-700 dark:text-violet-300'  },
  neutral: { bg: 'bg-muted',    text: 'text-muted-foreground'    },
};

function getTone(tone?: string) {
  return toneStyles[tone ?? 'neutral'] ?? toneStyles.neutral;
}

interface TimelineIconProps {
  icon: string;
  tone?: string;
  title: string;
  /** Semantic label for the category, e.g. "Consulta", "Vacinação" */
  categoryLabel?: string;
}

export function TimelineIcon({ icon, tone, title, categoryLabel }: TimelineIconProps) {
  const t = getTone(tone);

  return (
    <div
      className={cn(
        'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg',
        'ring-4 ring-card',
        t.bg,
        t.text,
      )}
      aria-label={`${categoryLabel ?? 'Evento'}: ${title}`}
      role="img"
    >
      {icon}
    </div>
  );
}
