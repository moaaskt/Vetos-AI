import { cn } from '../../../lib/utils';

interface SummaryCardProps {
  icon: string;
  label: string;
  value: string;
  /** If true, spans 2 columns on sm+ screens */
  wide?: boolean;
}

export function SummaryCard({ icon, label, value, wide }: SummaryCardProps) {
  return (
    <div
      className={cn(
        'flex flex-col justify-between gap-2 rounded-lg border border-border bg-muted/40 p-4',
        wide && 'sm:col-span-2',
      )}
    >
      <div className="flex items-center gap-2">
        <span className="text-lg" aria-hidden="true">{icon}</span>
        <span className="text-xs font-medium text-muted-foreground">
          {label}
        </span>
      </div>
      <span className="text-sm font-semibold tabular-nums leading-snug text-foreground">
        {value}
      </span>
    </div>
  );
}
