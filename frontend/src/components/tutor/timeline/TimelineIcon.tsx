import { cn } from '../../../lib/utils';

// ─── Semantic tone tokens ────────────────────────────────────────────────────
// Cores sólidas de status (classes .icon-* do index.css): fundo sólido
// escuro + ícone claro, sem tint pastel.
const toneStyles: Record<string, { bg: string; text: string }> = {
  blue:    { bg: 'icon-info',    text: '' },
  green:   { bg: 'icon-success', text: '' },
  amber:   { bg: 'icon-warning', text: '' },
  red:     { bg: 'icon-danger',  text: '' },
  purple:  { bg: 'icon-violet',  text: '' },
  neutral: { bg: 'icon-neutral', text: '' },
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
