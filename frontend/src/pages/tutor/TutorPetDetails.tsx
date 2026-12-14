import { useEffect, useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { TutorLayout } from '../../components/tutor/TutorLayout';
import { tutorApi } from '../../services/api/tutor';
import type { TimelineEvent } from '../../services/api/tutor';
import { cn } from '../../lib/utils';
import { AlertCircle, ArrowLeft, ArrowUpRight } from 'lucide-react';
import { PetHeroCard } from '../../components/tutor/PetHeroCard';
import { HealthSummary } from '../../components/tutor/HealthSummary';
import { FilterChips, type FilterType } from '../../components/tutor/FilterChips';
import {
  TimelineBadge,
  TimelineIcon,
  TimelineGroupHeader,
  EmptyTimelineState,
} from '../../components/tutor/timeline';

// ─── Tone category labels ────────────────────────────────────────────────────
// Immutable map outside render cycle — used for accessible labels on icons.
const toneCategoryLabels: Record<string, string> = {
  blue: 'Consulta',
  green: 'Vacinação',
  amber: 'Atenção',
  red: 'Alerta',
  purple: 'Prescrição',
  neutral: 'Evento',
};

// ─── Skeletons ────────────────────────────────────────────────────────────────
function PetDetailsSkeleton() {
  return (
    <TutorLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8" aria-busy="true" aria-label="Carregando detalhes do pet">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column (Hero & Resumos) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="h-72 space-y-4 rounded-lg border border-border bg-card p-6 animate-pulse">
              <div className="h-24 w-24 rounded-full bg-muted mx-auto" />
              <div className="h-6 w-32 rounded-lg bg-muted mx-auto" />
              <div className="h-4 w-48 rounded bg-muted mx-auto" />
              <div className="h-4 w-40 rounded bg-muted mx-auto" />
            </div>
            <div className="h-52 space-y-4 rounded-lg border border-border bg-card p-6 animate-pulse">
              <div className="h-5 w-36 rounded bg-muted" />
              <div className="grid grid-cols-2 gap-3">
                <div className="h-16 rounded-lg bg-muted" />
                <div className="h-16 rounded-lg bg-muted" />
                <div className="h-16 rounded-lg bg-muted" />
                <div className="h-16 rounded-lg bg-muted" />
              </div>
            </div>
          </div>
          {/* Right Column (Timeline) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="h-12 w-72 rounded-lg bg-muted animate-pulse" />
            <div className="space-y-6 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex gap-4">
                  <div className="h-10 w-10 rounded-full bg-muted shrink-0" />
                  <div className="flex-1 space-y-2.5">
                    <div className="h-4 w-40 rounded bg-muted" />
                    <div className="h-3 w-56 rounded bg-muted" />
                    <div className="h-3 w-32 rounded bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </TutorLayout>
  );
}

// ─── Error state ─────────────────────────────────────────────────────────────
function ErrorState({ message }: { message: string }) {
  return (
    <TutorLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col items-center justify-center rounded-lg border border-border bg-card px-6 py-16 text-center" role="alert">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mb-1.5 font-heading text-lg font-semibold tracking-[-0.02em] text-foreground">{message}</h3>
          <p className="mb-6 max-w-sm text-sm leading-relaxed text-muted-foreground">Verifique se você possui permissão para acessar este pet ou tente novamente.</p>
          <Link
            to="/tutor"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Voltar para meus pets
          </Link>
        </div>
      </div>
    </TutorLayout>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export function TutorPetDetails() {
  const { id } = useParams<{ id: string }>();
  const [pet, setPet] = useState<any>(null);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterType>('ALL');

  useEffect(() => {
    if (!id) return;
    const fetchData = async () => {
      try {
        const [petData, timelineData] = await Promise.all([
          tutorApi.getPetDetails(id),
          tutorApi.getPetTimeline(id),
        ]);
        setPet(petData);
        setTimeline(timelineData);
      } catch (err) {
        console.error('Error fetching pet details:', err);
        setError('Não foi possível carregar as informações do pet.');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  // ─── Extract Health Summary Data (No placeholder invention) ────────────────
  const healthSummaries = useMemo(() => {
    if (!pet) return null;

    const vaccinesVal = timeline.some(t => t.type === 'VACCINE')
      ? `${timeline.filter(t => t.type === 'VACCINE').length} aplicadas`
      : 'Nenhuma vacina registrada';

    const weightVal = pet.weightRecords && pet.weightRecords.length > 0
      ? `${pet.weightRecords[0].weight} kg`
      : timeline.some(t => t.type === 'WEIGHT')
      ? timeline.filter(t => t.type === 'WEIGHT')[0].subtitle || 'Registrado'
      : 'Não registrado';

    const allergiesVal = pet.allergies && pet.allergies.length > 0
      ? pet.allergies.map((a: any) => a.name).join(', ')
      : 'Nenhuma alergia relatada';

    const treatmentsVal = timeline.some(t => t.type === 'PRESCRIPTION')
      ? timeline.filter(t => t.type === 'PRESCRIPTION')[0].subtitle || 'Tratamento em curso'
      : 'Sem tratamentos ativos';

    const nextAppt = pet.appointments && pet.appointments[0];
    let nextApptVal = 'Sem consultas agendadas';
    if (nextAppt) {
      const d = new Date(nextAppt.date);
      const day = d.getDate().toString().padStart(2, '0');
      const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
      const month = months[d.getMonth()];
      const year = d.getFullYear();
      const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      const reason = nextAppt.reason || 'Consulta de rotina';
      nextApptVal = `${day} ${month} ${year} • ${time} - ${reason}`;
    }

    return {
      vaccinesSummary: vaccinesVal,
      weightSummary: weightVal,
      allergiesSummary: allergiesVal,
      treatmentsSummary: treatmentsVal,
      nextAppointmentSummary: nextApptVal,
    };
  }, [pet, timeline]);

  // ─── Filter & Group Timeline ────────────────────────────────────────────────
  const counts = useMemo<Record<FilterType, number>>(() => {
    return {
      ALL: timeline.length,
      VACCINE: timeline.filter(t => t.type === 'VACCINE').length,
      APPOINTMENT: timeline.filter(t => t.type === 'APPOINTMENT').length,
      PRESCRIPTION: timeline.filter(t => t.type === 'PRESCRIPTION').length,
      EXAM: timeline.filter(t => t.type === 'ATTACHMENT' || t.title.toLowerCase().includes('exame')).length,
    };
  }, [timeline]);

  const filteredEvents = useMemo(() => {
    return timeline.filter((event) => {
      if (activeFilter === 'ALL') return true;
      if (activeFilter === 'EXAM') {
        return event.type === 'ATTACHMENT' || event.title.toLowerCase().includes('exame');
      }
      return event.type === activeFilter;
    });
  }, [timeline, activeFilter]);

  const groupedEvents = useMemo<Record<string, TimelineEvent[]>>(() => {
    const groups: Record<string, TimelineEvent[]> = {};
    filteredEvents.forEach((event) => {
      const dateObj = new Date(event.occurredAt);
      const monthYear = dateObj.toLocaleDateString('pt-BR', {
        month: 'long',
        year: 'numeric',
      });
      const formattedGroupHeader = monthYear.charAt(0).toUpperCase() + monthYear.slice(1);
      if (!groups[formattedGroupHeader]) {
        groups[formattedGroupHeader] = [];
      }
      groups[formattedGroupHeader].push(event);
    });
    return groups;
  }, [filteredEvents]);

  // ─── Early returns (all hooks above) ───────────────────────────────────────
  if (loading) return <PetDetailsSkeleton />;
  if (error) return <ErrorState message={error} />;
  if (!pet) return <ErrorState message="Pet não encontrado." />;

  const {
    vaccinesSummary,
    weightSummary,
    allergiesSummary,
    treatmentsSummary,
    nextAppointmentSummary,
  } = healthSummaries!;

  return (
    <TutorLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Navigation Breadcrumb */}
        <nav className="mb-6 flex justify-between items-center" aria-label="Navegação">
          <Link
            to="/tutor"
            className="-ml-1 inline-flex items-center gap-1.5 rounded-md px-1 py-1 text-sm font-semibold text-primary underline-offset-4 transition-colors duration-150 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
            aria-label="Voltar para a página inicial do tutor"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Meus Pets
          </Link>
          <span className="text-xs text-muted-foreground hidden sm:inline">Portal do Tutor · Detalhes de Saúde</span>
        </nav>

        {/* 2-Column Responsive Layout: Hero/Resumo (Left) & Timeline (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          
          {/* LEFT COLUMN: Hero + Resumo de Saúde */}
          <aside className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
            <PetHeroCard pet={pet} />
            <HealthSummary
              vaccinesSummary={vaccinesSummary}
              weightSummary={weightSummary}
              allergiesSummary={allergiesSummary}
              treatmentsSummary={treatmentsSummary}
              nextAppointmentSummary={nextAppointmentSummary}
            />
          </aside>

          {/* RIGHT COLUMN: Timeline with category chips and grouped events */}
          <section className="space-y-5 rounded-lg border border-border bg-card p-5 sm:p-6 lg:col-span-7" aria-label="Diário de Saúde">
            <div>
              <h2 className="font-heading text-xl font-semibold tracking-[-0.02em] text-foreground">Diário de Saúde</h2>
              <p className="mb-4 mt-1 text-sm leading-relaxed text-muted-foreground">Acompanhe o histórico de cuidados do seu pet.</p>
            </div>

            {/* Filter chips */}
            <FilterChips
              activeFilter={activeFilter}
              onChange={setActiveFilter}
              counts={counts}
            />

            {/* Event list with filter transition */}
            <div
              key={activeFilter}
              className="animate-in fade-in-0 duration-150"
            >
              {filteredEvents.length === 0 ? (
                <EmptyTimelineState petName={pet.name} />
              ) : (
                <div className="space-y-8 pt-2">
                  {Object.entries(groupedEvents).map(([monthYear, events]) => (
                    <div key={monthYear} className="space-y-4">
                      {/* Month/Year centered divider */}
                      <TimelineGroupHeader label={monthYear} />

                      <ul role="list" className="space-y-5">
                        {events.map((event, idx) => (
                          <li key={event.id} className="relative group">
                            {/* Timeline vertical connector */}
                            {idx !== events.length - 1 && (
                              <span
                                className="absolute left-5 top-12 -ml-px h-[calc(100%-8px)] w-px bg-border"
                                aria-hidden="true"
                              />
                            )}

                            <div className="relative flex items-start gap-4">
                              {/* Category Icon Badge */}
                              <TimelineIcon
                                icon={event.icon}
                                tone={event.tone}
                                title={event.title}
                                categoryLabel={toneCategoryLabels[event.tone ?? 'neutral']}
                              />

                              {/* Content Card */}
                              <div className={cn(
                                'min-w-0 flex-1 rounded-lg border border-border bg-background p-4',
                                'transition-[border-color] duration-150 ease-out-strong',
                                'hover:border-primary/40 focus-within:border-primary/40',
                              )}>
                                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="truncate text-sm font-semibold text-foreground">
                                      {event.title}
                                    </span>
                                    {event.type === 'APPOINTMENT' && (
                                      <TimelineBadge
                                        variant={event.icon === '⏰' ? 'scheduled' : 'completed'}
                                      />
                                    )}
                                  </div>
                                  <time
                                    dateTime={event.occurredAt}
                                    className="text-xs text-muted-foreground font-medium tabular-nums"
                                  >
                                    {(() => {
                                      const d = new Date(event.occurredAt);
                                      const datePart = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
                                      const timePart = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                                      const cleanDate = datePart.replace(/\s*de\s*/gi, ' ');
                                      return `${cleanDate} • ${timePart}`;
                                    })()}
                                  </time>
                                </div>

                                {event.subtitle && (
                                  <p className="mt-1 text-sm font-medium text-primary">
                                    {event.subtitle}
                                  </p>
                                )}

                                {event.description && (
                                  <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                                    {event.description}
                                  </p>
                                )}

                                {event.action && (
                                  <div className="mt-3">
                                    <a
                                      href={event.action.href}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      aria-label={`${event.action.label} (abre em nova aba)`}
                                      className={cn(
                                        'inline-flex h-9 items-center gap-1.5 rounded-lg border border-input bg-card px-3',
                                        'text-sm font-semibold text-foreground hover:border-primary/40 hover:bg-accent/40',
                                        'transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70',
                                      )}
                                    >
                                      {event.action.label}
                                      <ArrowUpRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                                    </a>
                                  </div>
                                )}
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

        </div>
      </div>
    </TutorLayout>
  );
}
