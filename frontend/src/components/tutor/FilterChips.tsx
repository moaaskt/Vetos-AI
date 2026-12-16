import { FlaskConical, LayoutList, Pill, Stethoscope, Syringe } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';

export type FilterType = 'ALL' | 'VACCINE' | 'APPOINTMENT' | 'PRESCRIPTION' | 'EXAM';

interface FilterChipsProps {
  activeFilter: FilterType;
  onChange: (filter: FilterType) => void;
  counts: Record<FilterType, number>;
}

const filters: { type: FilterType; label: string; icon: LucideIcon }[] = [
  { type: 'ALL', label: 'Tudo', icon: LayoutList },
  { type: 'VACCINE', label: 'Vacinas', icon: Syringe },
  { type: 'APPOINTMENT', label: 'Consultas', icon: Stethoscope },
  { type: 'PRESCRIPTION', label: 'Receitas', icon: Pill },
  { type: 'EXAM', label: 'Exames', icon: FlaskConical },
];

export function FilterChips({ activeFilter, onChange, counts }: FilterChipsProps) {
  return (
    <div role="group" aria-label="Filtrar eventos por categoria">
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 scrollbar-none">
        {filters.map((filter) => {
          const isSelected = activeFilter === filter.type;
          const Icon = filter.icon;
          return (
            <button
              key={filter.type}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${filter.label}: ${counts[filter.type]} eventos`}
              onClick={() => onChange(filter.type)}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium',
                'transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97]',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card',
                isSelected
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent/40',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{filter.label}</span>
              <span
                className={cn(
                  'ml-0.5 rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums',
                  isSelected ? 'bg-primary-foreground text-primary' : 'badge-neutral',
                )}
              >
                {counts[filter.type]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
