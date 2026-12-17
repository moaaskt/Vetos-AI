import {
  CalendarClock,
  FileSignature,
  FileText,
  Paperclip,
  PawPrint,
  Scale,
  Stethoscope,
  Syringe,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../../lib/utils';
import type { TimelineEvent } from '../../../services/api/tutor';

// Cores sólidas de status (classes .icon-* do index.css): fundo sólido
// escuro + ícone claro, sem tint pastel. O ícone é escolhido pelo tipo do
// evento — o emoji que o backend manda em `icon` não é exibido.
const toneStyles: Record<string, string> = {
  blue: 'icon-info',
  green: 'icon-success',
  amber: 'icon-warning',
  red: 'icon-danger',
  purple: 'icon-violet',
  neutral: 'icon-neutral',
};

const typeIcons: Record<TimelineEvent['type'], LucideIcon> = {
  APPOINTMENT: Stethoscope,
  VACCINE: Syringe,
  WEIGHT: Scale,
  PRESCRIPTION: FileText,
  ATTACHMENT: Paperclip,
  CONSENT: FileSignature,
};

interface TimelineIconProps {
  type: TimelineEvent['type'];
  /** Consulta/vacina futura (agendada) ganha o relógio. */
  scheduled?: boolean;
  tone?: string;
  title: string;
  /** Semantic label for the category, e.g. "Consulta", "Vacinação" */
  categoryLabel?: string;
}

export function TimelineIcon({ type, scheduled, tone, title, categoryLabel }: TimelineIconProps) {
  const Icon = scheduled ? CalendarClock : (typeIcons[type] ?? PawPrint);

  return (
    <div
      className={cn(
        'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
        'ring-4 ring-card',
        toneStyles[tone ?? 'neutral'] ?? toneStyles.neutral,
      )}
      aria-label={`${categoryLabel ?? 'Evento'}: ${title}`}
      role="img"
    >
      <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
    </div>
  );
}
