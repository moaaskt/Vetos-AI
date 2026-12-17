import { useCallback, useEffect, useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { TutorLayout } from '../../components/tutor/TutorLayout';
import { tutorApi } from '../../services/api/tutor';
import type { TimelineEvent, TutorPetDetails as TutorPetDetailsData } from '../../services/api/tutor';
import { apiErrorMessage } from '../../lib/api';
import {
  formatDateTimeWithPreferences,
  resolveDisplayPreferences,
} from '../../lib/datePreferences';
import { cn } from '../../lib/utils';
import { AlertCircle, ArrowLeft, ArrowUpRight, Download, Loader2 } from 'lucide-react';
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
              <div className="h-4 w-48 max-w-full rounded bg-muted mx-auto" />
              <div className="h-4 w-40 max-w-full rounded bg-muted mx-auto" />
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
            <div className="h-12 w-72 max-w-full rounded-lg bg-muted animate-pulse" />
            <div className="space-y-6 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex gap-4">
                  <div className="h-10 w-10 rounded-full bg-muted shrink-0" />
                  <div className="flex-1 space-y-2.5">
                    <div className="h-4 w-40 rounded bg-muted" />
                    <div className="h-3 w-56 max-w-full rounded bg-muted" />
                    <div className="h-3 w-32 max-w-full rounded bg-muted" />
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
function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <TutorLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col items-center justify-center rounded-lg border border-border bg-card px-6 py-16 text-center" role="alert">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full icon-danger">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mb-1.5 font-heading text-lg font-semibold tracking-[-0.02em] text-foreground">{message}</h3>
          <p className="mb-6 max-w-sm text-sm leading-relaxed text-muted-foreground">Verifique se você possui permissão para acessar este pet ou tente novamente.</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-10 items-center rounded-lg border border-input bg-card px-4 text-sm font-semibold text-foreground hover:border-primary/40 hover:bg-accent/40 transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
            >
              Tentar novamente
            </button>
          )}
          <Link
            to="/tutor"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Voltar para meus pets
          </Link>
          </div>
        </div>
      </div>
    </TutorLayout>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export function TutorPetDetails() {
  const { id } = useParams<{ id: string }>();
  const [pet, setPet] = useState<TutorPetDetailsData | null>(null);
  // Preferências da clínica do pet (timezone/dateFormat do detalhe),
  // aplicadas localmente: o cache de datePreferences é global e pertence
  // à sessão principal — a área do tutor não sobrescreve esse cache.
  const displayPreferences = useMemo(
    () =>
      resolveDisplayPreferences(
        pet ? { timezone: pet.clinic.timezone, dateFormat: pet.clinic.dateFormat } : null,
      ),
    [pet],
  );
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterType>('ALL');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadErrorId, setDownloadErrorId] = useState<string | null>(null);

  // Anexo/exame: o id do evento ATTACHMENT é o attachmentId e o subtitle é
  // o nome do arquivo (AttachmentsProvider). O download exige Bearer, então
  // busca o blob autenticado em vez de âncora simples.
  const handleDownloadAttachment = useCallback(
    async (event: TimelineEvent) => {
      if (!id || downloadingId) return;
      setDownloadingId(event.id);
      setDownloadErrorId(null);
      try {
        const { blob, filename } = await tutorApi.downloadAttachment(id, event.id);
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = filename || event.subtitle || 'exame';
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(objectUrl);
      } catch (downloadError) {
        console.error('Error downloading attachment:', downloadError);
        setDownloadErrorId(event.id);
      } finally {
        setDownloadingId(null);
      }
    },
    [id, downloadingId],
  );

  const fetchData = useCallback(() => {
    if (!id) {
      return Promise.resolve().then(() => {
        setLoading(false);
        setError('Pet não encontrado.');
      });
    }
    return Promise.all([tutorApi.getPetDetails(id), tutorApi.getPetTimeline(id)])
      .then(([petData, timelineData]) => {
        setPet(petData);
        setTimeline(timelineData);
        setError(null);
      })
      .catch((err) => {
        // Sessão expirada sem refresh já redireciona ao login pelo interceptor.
        console.error('Error fetching pet details:', err);
        const status = (err as { response?: { status?: number } })?.response?.status;
        setError(
          status === 404
            ? apiErrorMessage(err, 'Pet não encontrado.')
            : 'Não foi possível carregar as informações do pet.',
        );
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const retry = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchData();
  }, [fetchData]);

  // ─── Extract Health Summary Data (No placeholder invention) ────────────────
  const healthSummaries = useMemo(() => {
    if (!pet) return null;

    const vaccinesVal = timeline.some(t => t.type === 'VACCINE')
      ? `${timeline.filter(t => t.type === 'VACCINE').length} aplicadas`
      : 'Nenhuma vacina registrada';

    const weightVal = pet.weightRecords && pet.weightRecords.length > 0
      ? `${Number(pet.weightRecords[0].weight).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`
      : timeline.some(t => t.type === 'WEIGHT')
      ? timeline.filter(t => t.type === 'WEIGHT')[0].subtitle || 'Registrado'
      : 'Não registrado';

    const allergiesVal = pet.allergies && pet.allergies.length > 0
      ? pet.allergies.map((allergy) => allergy.name).join(', ')
      : 'Nenhuma alergia relatada';

    const treatmentsVal = timeline.some(t => t.type === 'PRESCRIPTION')
      ? timeline.filter(t => t.type === 'PRESCRIPTION')[0].subtitle || 'Tratamento em curso'
      : 'Sem tratamentos ativos';

    const nextAppt = pet.appointments && pet.appointments[0];
    let nextApptVal = 'Sem consultas agendadas';
    if (nextAppt) {
      const formatted = formatDateTimeWithPreferences(nextAppt.date, displayPreferences);
      const reason = nextAppt.reason || 'Consulta de rotina';
      nextApptVal = formatted ? `${formatted} - ${reason}` : reason;
    }

    return {
      vaccinesSummary: vaccinesVal,
      weightSummary: weightVal,
      allergiesSummary: allergiesVal,
      treatmentsSummary: treatmentsVal,
      nextAppointmentSummary: nextApptVal,
    };
  }, [pet, timeline, displayPreferences]);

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
        timeZone: displayPreferences.timezone,
      });
      const formattedGroupHeader = monthYear.charAt(0).toUpperCase() + monthYear.slice(1);
      if (!groups[formattedGroupHeader]) {
        groups[formattedGroupHeader] = [];
      }
      groups[formattedGroupHeader].push(event);
    });
    return groups;
  }, [filteredEvents, displayPreferences.timezone]);

  // ─── Early returns (all hooks above) ───────────────────────────────────────
  if (loading) return <PetDetailsSkeleton />;
  if (error) return <ErrorState message={error} onRetry={retry} />;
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
                                type={event.type}
                                // Backend ainda não manda status; o relógio no
                                // campo icon é o sinal de agendada (consulta/vacina).
                                scheduled={event.icon === '⏰'}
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
                                    className="shrink-0 text-xs text-muted-foreground font-medium tabular-nums"
                                  >
                                    {formatDateTimeWithPreferences(event.occurredAt, displayPreferences)}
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

                                {event.type === 'ATTACHMENT' && (
                                  <div className="mt-3">
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadAttachment(event)}
                                      disabled={downloadingId === event.id}
                                      aria-label={`Baixar exame${event.subtitle ? `: ${event.subtitle}` : ''}`}
                                      className={cn(
                                        'inline-flex h-9 items-center gap-1.5 rounded-lg border border-input bg-card px-3',
                                        'text-sm font-semibold text-foreground hover:border-primary/40 hover:bg-accent/40',
                                        'transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70',
                                        'disabled:cursor-wait disabled:opacity-60 disabled:active:scale-100',
                                      )}
                                    >
                                      {downloadingId === event.id ? (
                                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />
                                      ) : (
                                        <Download className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                                      )}
                                      {downloadingId === event.id ? 'Baixando…' : 'Baixar exame'}
                                    </button>
                                    {downloadErrorId === event.id && (
                                      <p className="mt-2 text-sm text-destructive" role="alert">
                                        Não foi possível baixar o exame agora. Tente novamente.
                                      </p>
                                    )}
                                  </div>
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
