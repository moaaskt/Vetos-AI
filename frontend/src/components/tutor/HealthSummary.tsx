import { CalendarClock, Pill, Scale, ShieldCheck, TriangleAlert } from 'lucide-react';
import { SummaryCard } from './timeline/SummaryCard';

interface HealthSummaryProps {
  vaccinesSummary: string;
  weightSummary: string;
  allergiesSummary: string;
  treatmentsSummary: string;
  nextAppointmentSummary: string;
}

const iconClassName = 'h-4 w-4 shrink-0';

export function HealthSummary({
  vaccinesSummary,
  weightSummary,
  allergiesSummary,
  treatmentsSummary,
  nextAppointmentSummary,
}: HealthSummaryProps) {
  return (
    <div className="space-y-4 rounded-lg border border-border bg-card p-6">
      <h2 className="font-heading text-base font-semibold tracking-[-0.02em] text-foreground">
        Resumo de Saúde
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SummaryCard
          icon={<ShieldCheck className={iconClassName} strokeWidth={1.75} aria-hidden="true" />}
          label="Vacinas"
          value={vaccinesSummary}
        />
        <SummaryCard
          icon={<Scale className={iconClassName} strokeWidth={1.75} aria-hidden="true" />}
          label="Peso"
          value={weightSummary}
        />
        <SummaryCard
          icon={<TriangleAlert className={iconClassName} strokeWidth={1.75} aria-hidden="true" />}
          label="Alergias"
          value={allergiesSummary}
        />
        <SummaryCard
          icon={<Pill className={iconClassName} strokeWidth={1.75} aria-hidden="true" />}
          label="Tratamentos"
          value={treatmentsSummary}
        />
        <SummaryCard
          icon={<CalendarClock className={iconClassName} strokeWidth={1.75} aria-hidden="true" />}
          label="Próxima Consulta"
          value={nextAppointmentSummary}
          wide
        />
      </div>
    </div>
  );
}
