import { cn } from '../../../lib/utils';

// ─── Appointment status badge styles ─────────────────────────────────────────
// Status com texto + cor: tint translúcido + texto escuro no claro / claro no dark.
const badgeVariants = {
  scheduled: {
    className: 'bg-amber-500/10 text-amber-700 ring-1 ring-amber-500/25 dark:text-amber-300',
    label: 'Agendada',
  },
  completed: {
    className: 'bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300',
    label: 'Realizada',
  },
} as const;

type BadgeVariant = keyof typeof badgeVariants;

interface TimelineBadgeProps {
  variant: BadgeVariant;
  className?: string;
}

export function TimelineBadge({ variant, className }: TimelineBadgeProps) {
  const config = badgeVariants[variant];

  return (
    <span
      className={cn(
        'inline-flex select-none items-center rounded-full px-2 py-0.5 text-xs font-medium',
        config.className,
        className,
      )}
    >
      {config.label}
    </span>
  );
}
