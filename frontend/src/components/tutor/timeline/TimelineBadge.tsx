import { cn } from '../../../lib/utils';

// ─── Appointment status badge styles ─────────────────────────────────────────
// Status com texto + cor sólida (classes .badge-* do index.css).
const badgeVariants = {
  scheduled: {
    className: 'badge-warning',
    label: 'Agendada',
  },
  completed: {
    className: 'badge-success',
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
