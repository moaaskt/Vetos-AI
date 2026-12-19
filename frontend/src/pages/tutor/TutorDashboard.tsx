import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CalendarDays,
  ChevronRight,
  Clock,
  Mail,
  MapPin,
  PawPrint,
  Phone,
  Syringe,
  TriangleAlert,
} from 'lucide-react';
import { TutorLayout } from '../../components/tutor/TutorLayout';
import { PetAvatar } from '../../components/PetAvatar';
import { ClinicLogo } from '../../components/tutor/ClinicLogo';
import { tutorApi } from '../../services/api/tutor';
import type {
  TimelineEvent,
  TutorClinicDetails,
  TutorPet,
  TutorPetDetails,
  TutorProfile,
} from '../../services/api/tutor';

/**
 * Página principal do tutor com vida, sem inventar dado: tudo vem do que a
 * API já expõe — perfil, pets, detalhe (alergias, peso, clínica com contato
 * e horários) e timeline (próxima consulta agendada e próxima vacina).
 * Falha no detalhe/timeline de um pet degrada só o card dele.
 */

interface PetCare {
  nextAppointment?: TimelineEvent;
  nextVaccine?: TimelineEvent;
  overdueVaccine?: TimelineEvent;
}

interface PetEnriched {
  pet: TutorPet;
  details?: TutorPetDetails;
  care: PetCare;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(date: Date): number {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy.getTime();
}

function daysUntil(iso: string): number {
  return Math.round((startOfDay(new Date(iso)) - startOfDay(new Date())) / DAY_MS);
}

function relativeDay(iso: string): string {
  const days = daysUntil(iso);
  if (days === 0) return 'hoje';
  if (days === 1) return 'amanhã';
  if (days > 1) return `em ${days} dias`;
  if (days === -1) return 'venceu ontem';
  return `venceu há ${Math.abs(days)} dias`;
}

function formatDate(iso: string, timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'short',
      timeZone,
    }).format(new Date(iso));
  } catch {
    return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(
      new Date(iso),
    );
  }
}

function formatTime(iso: string, timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone,
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

function deriveCare(timeline: TimelineEvent[]): PetCare {
  const now = Date.now();
  const future = (event: TimelineEvent) => new Date(event.occurredAt).getTime() >= now - DAY_MS;
  const byDate = (a: TimelineEvent, b: TimelineEvent) =>
    new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime();

  const nextAppointment = timeline
    .filter((event) => event.type === 'APPOINTMENT' && event.title === 'Consulta agendada' && future(event))
    .sort(byDate)[0];

  const upcomingVaccines = timeline
    .filter((event) => event.type === 'VACCINE' && event.title === 'Próxima vacina')
    .sort(byDate);
  const nextVaccine = upcomingVaccines.find((event) => daysUntil(event.occurredAt) >= 0);
  const overdueVaccine = upcomingVaccines.filter((event) => daysUntil(event.occurredAt) < 0).pop();

  return { nextAppointment, nextVaccine, overdueVaccine };
}

const WEEK_DAYS: Array<[string, string]> = [
  ['monday', 'Seg'],
  ['tuesday', 'Ter'],
  ['wednesday', 'Qua'],
  ['thursday', 'Qui'],
  ['friday', 'Sex'],
  ['saturday', 'Sáb'],
  ['sunday', 'Dom'],
];

function formatOpeningHours(openingHours: unknown): string | null {
  if (!openingHours || typeof openingHours !== 'object') return null;
  const hours = openingHours as Record<string, { open?: boolean; opensAt?: string; closesAt?: string }>;
  const parts = WEEK_DAYS.filter(([key]) => hours[key]?.open && hours[key]?.opensAt && hours[key]?.closesAt).map(
    ([key, label]) => `${label} ${hours[key].opensAt}–${hours[key].closesAt}`,
  );
  return parts.length > 0 ? parts.join(' · ') : null;
}

export function TutorDashboard() {
  const [profile, setProfile] = useState<TutorProfile | null>(null);
  const [pets, setPets] = useState<PetEnriched[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(() => {
    return Promise.all([tutorApi.getProfile(), tutorApi.getPets()])
      .then(async ([profileData, petsData]) => {
        setProfile(profileData);
        const enriched = await Promise.all(
          petsData.map(async (pet): Promise<PetEnriched> => {
            const [detailsResult, timelineResult] = await Promise.allSettled([
              tutorApi.getPetDetails(pet.id),
              tutorApi.getPetTimeline(pet.id),
            ]);
            return {
              pet,
              details: detailsResult.status === 'fulfilled' ? detailsResult.value : undefined,
              care: timelineResult.status === 'fulfilled' ? deriveCare(timelineResult.value) : {},
            };
          }),
        );
        setPets(enriched);
        setError(null);
      })
      .catch((fetchError) => {
        // Sessão expirada sem refresh já redireciona ao login pelo interceptor;
        // aqui é falha de rede/servidor — não fingir lista vazia.
        console.error('Error fetching tutor data:', fetchError);
        setError('Não foi possível carregar seus pets agora.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const retry = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchData();
  }, [fetchData]);

  const firstName = profile?.name?.trim().split(' ')[0];

  const summary = useMemo(() => {
    if (pets.length === 0) return null;
    const overdue = pets.filter((entry) => entry.care.overdueVaccine);
    const soonAppointment = pets
      .filter((entry) => entry.care.nextAppointment)
      .sort(
        (a, b) =>
          new Date(a.care.nextAppointment!.occurredAt).getTime() -
          new Date(b.care.nextAppointment!.occurredAt).getTime(),
      )[0];
    const parts: string[] = [];
    if (overdue.length > 0) {
      parts.push(
        overdue.length === 1
          ? `${overdue[0].pet.name} tem vacina vencida`
          : `${overdue.length} pets com vacina vencida`,
      );
    }
    if (soonAppointment?.care.nextAppointment) {
      parts.push(
        `próxima consulta de ${soonAppointment.pet.name} ${relativeDay(soonAppointment.care.nextAppointment.occurredAt)}`,
      );
    }
    if (parts.length === 0) {
      return pets.length === 1
        ? 'Tudo em dia por aqui. Veja como está seu pet.'
        : 'Tudo em dia por aqui. Veja como estão seus pets.';
    }
    const sentence = parts.join(' · ');
    return sentence.charAt(0).toUpperCase() + sentence.slice(1) + '.';
  }, [pets]);

  const clinics = useMemo(() => {
    const byId = new Map<string, TutorClinicDetails>();
    for (const entry of pets) {
      if (entry.details?.clinic) byId.set(entry.details.clinic.id, entry.details.clinic);
    }
    return [...byId.values()];
  }, [pets]);

  return (
    <TutorLayout>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div aria-busy="true" aria-label="Carregando seus pets">
            <div className="space-y-2 border-b border-border pb-5 animate-pulse">
              <div className="h-8 w-56 max-w-full rounded-lg bg-muted" />
              <div className="h-4 w-72 max-w-full rounded bg-muted" />
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 animate-pulse">
              {[1, 2].map((item) => (
                <div key={item} className="rounded-lg border border-border bg-card p-5">
                  <div className="flex items-center gap-4">
                    <div className="h-20 w-20 shrink-0 rounded-lg bg-muted" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="h-5 w-32 max-w-full rounded bg-muted" />
                      <div className="h-3 w-48 max-w-full rounded bg-muted" />
                    </div>
                  </div>
                  <div className="mt-5 space-y-2 border-t border-border pt-4">
                    <div className="h-3 w-56 max-w-full rounded bg-muted" />
                    <div className="h-3 w-44 max-w-full rounded bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : error ? (
          <div
            className="flex flex-col items-center justify-center rounded-lg border border-border bg-card px-6 py-16 text-center"
            role="alert"
          >
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full icon-danger">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mb-1.5 font-heading text-lg font-semibold tracking-[-0.02em] text-foreground">
              {error}
            </h1>
            <p className="mb-6 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Verifique sua conexão e tente novamente.
            </p>
            <button
              type="button"
              onClick={retry}
              className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              Tentar novamente
            </button>
          </div>
        ) : (
          <>
            <header className="border-b border-border pb-5">
              <h1 className="font-heading text-3xl font-semibold tracking-[-0.02em] text-foreground">
                {greeting()}
                {firstName ? `, ${firstName}` : ''}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {summary ?? 'Bem-vindo ao Portal do Tutor VetOS.'}
              </p>
            </header>

            <h2 className="mb-4 mt-8 font-heading text-lg font-semibold tracking-[-0.02em] text-foreground">
              Meus pets
            </h2>

            {pets.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card px-6 py-14 text-center">
                <div
                  className="mb-4 flex h-14 w-14 items-center justify-center rounded-full icon-primary"
                  aria-hidden="true"
                >
                  <PawPrint className="h-7 w-7" strokeWidth={1.75} />
                </div>
                <p className="font-heading text-base font-semibold text-foreground">
                  Ainda não encontramos seu pet por aqui
                </p>
                <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">
                  Se o seu pet já é atendido em uma clínica VetOS, confirme com a clínica se o
                  e-mail cadastrado é o mesmo usado neste acesso. Assim que o vínculo existir,
                  ele aparece aqui com consultas, vacinas e documentos.
                </p>
              </div>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2">
                {pets.map(({ pet, details, care }) => {
                  const timeZone = details?.clinic.timezone;
                  const allergies = details?.allergies ?? [];
                  const lastWeight = details?.weightRecords?.length
                    ? [...details.weightRecords].sort(
                        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
                      )[0]
                    : undefined;
                  const attention = care.overdueVaccine;

                  return (
                    <li key={pet.id} className="min-w-0">
                      <Link
                        to={`/tutor/pets/${pet.id}`}
                        className="group flex h-full flex-col rounded-lg border border-border bg-card p-5 transition-[border-color,transform] duration-150 ease-out-strong hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.99]"
                      >
                        <span className="flex items-start gap-4">
                          <PetAvatar
                            petId={pet.id}
                            name={pet.name}
                            hasPhoto={pet.hasPhoto}
                            photoSource="tutor"
                            className="h-20 w-20 shrink-0 rounded-lg"
                            textClassName="text-2xl"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="truncate font-heading text-xl font-semibold tracking-[-0.02em] text-foreground transition-colors duration-150 group-hover:text-primary">
                                {pet.name}
                              </span>
                              <ChevronRight
                                className="h-4 w-4 shrink-0 text-muted-foreground transition-[color,transform] duration-150 ease-out-strong group-hover:translate-x-0.5 group-hover:text-primary"
                                aria-hidden="true"
                              />
                            </span>
                            <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                              {[pet.breed || pet.species, pet.age ? `${pet.age} anos` : null]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                            <span className="mt-2.5 flex flex-wrap gap-1.5">
                              {attention ? (
                                <span className="inline-flex items-center gap-1 rounded-full badge-danger px-2 py-0.5 text-xs font-medium">
                                  <TriangleAlert className="h-3 w-3" aria-hidden="true" />
                                  Vacina vencida
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full badge-success px-2 py-0.5 text-xs font-medium">
                                  Em dia
                                </span>
                              )}
                              {allergies.length > 0 && (
                                <span className="inline-flex items-center rounded-full badge-warning px-2 py-0.5 text-xs font-medium">
                                  Alergia: {allergies.map((allergy) => allergy.name).join(', ')}
                                </span>
                              )}
                              {lastWeight && (
                                <span className="inline-flex items-center rounded-full badge-neutral px-2 py-0.5 text-xs font-medium tabular-nums">
                                  {lastWeight.weight} kg
                                </span>
                              )}
                            </span>
                          </span>
                        </span>

                        <span className="mt-5 block space-y-2.5 border-t border-border pt-4 text-sm">
                          {care.nextAppointment ? (
                            <span className="flex items-center gap-2.5">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md icon-primary">
                                <CalendarDays className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                              </span>
                              <span className="min-w-0 truncate text-foreground">
                                Consulta {relativeDay(care.nextAppointment.occurredAt)}
                                <span className="text-muted-foreground">
                                  {' '}
                                  · {formatDate(care.nextAppointment.occurredAt, timeZone)}
                                  {formatTime(care.nextAppointment.occurredAt, timeZone)
                                    ? ` às ${formatTime(care.nextAppointment.occurredAt, timeZone)}`
                                    : ''}
                                </span>
                              </span>
                            </span>
                          ) : (
                            <span className="flex items-center gap-2.5">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md icon-neutral">
                                <CalendarDays className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                              </span>
                              <span className="text-muted-foreground">Nenhuma consulta agendada</span>
                            </span>
                          )}

                          {attention ? (
                            <span className="flex items-center gap-2.5">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md icon-danger">
                                <Syringe className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                              </span>
                              <span className="min-w-0 truncate text-foreground">
                                {attention.subtitle || 'Vacina'}{' '}
                                <span className="text-muted-foreground">
                                  {relativeDay(attention.occurredAt)} ·{' '}
                                  {formatDate(attention.occurredAt, timeZone)}
                                </span>
                              </span>
                            </span>
                          ) : care.nextVaccine ? (
                            <span className="flex items-center gap-2.5">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md icon-success">
                                <Syringe className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                              </span>
                              <span className="min-w-0 truncate text-foreground">
                                Próxima vacina {relativeDay(care.nextVaccine.occurredAt)}
                                <span className="text-muted-foreground">
                                  {' '}
                                  · {care.nextVaccine.subtitle || 'Vacina'} ·{' '}
                                  {formatDate(care.nextVaccine.occurredAt, timeZone)}
                                </span>
                              </span>
                            </span>
                          ) : (
                            <span className="flex items-center gap-2.5">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md icon-neutral">
                                <Syringe className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                              </span>
                              <span className="text-muted-foreground">Sem vacina programada</span>
                            </span>
                          )}
                        </span>

                        {pet.clinic && (
                          <span className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                            <ClinicLogo
                              clinicId={pet.clinic.id}
                              name={pet.clinic.name}
                              hasLogo={pet.clinic.hasLogo}
                              className="h-6 w-6 rounded-md"
                              textClassName="text-[10px]"
                            />
                            <span className="truncate">{pet.clinic.name}</span>
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}

            {clinics.length > 0 && (
              <>
                <h2 className="mb-4 mt-10 font-heading text-lg font-semibold tracking-[-0.02em] text-foreground">
                  {clinics.length === 1 ? 'Sua clínica' : 'Suas clínicas'}
                </h2>
                <ul className="grid gap-4 sm:grid-cols-2">
                  {clinics.map((clinic) => {
                    const hours = formatOpeningHours(clinic.openingHours);
                    const address = [clinic.address, clinic.city, clinic.state]
                      .filter(Boolean)
                      .join(' · ');
                    return (
                      <li
                        key={clinic.id}
                        className="min-w-0 rounded-lg border border-border bg-card p-5"
                      >
                        <div className="flex items-center gap-3">
                          <ClinicLogo
                            clinicId={clinic.id}
                            name={clinic.name}
                            hasLogo={clinic.hasLogo}
                            className="h-11 w-11 rounded-lg"
                            textClassName="text-sm"
                          />
                          <p className="min-w-0 truncate font-heading text-base font-semibold tracking-[-0.02em] text-foreground">
                            {clinic.name}
                          </p>
                        </div>
                        <div className="mt-4 space-y-2 text-sm">
                          {clinic.phone && (
                            <p className="flex items-center gap-2.5">
                              <Phone className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                              <a
                                href={`tel:${clinic.phone.replace(/[^\d+]/g, '')}`}
                                className="font-medium text-foreground underline-offset-4 transition-colors duration-150 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
                              >
                                {clinic.phone}
                              </a>
                            </p>
                          )}
                          {clinic.email && (
                            <p className="flex items-center gap-2.5">
                              <Mail className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                              <a
                                href={`mailto:${clinic.email}`}
                                className="min-w-0 truncate font-medium text-foreground underline-offset-4 transition-colors duration-150 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
                              >
                                {clinic.email}
                              </a>
                            </p>
                          )}
                          {address && (
                            <p className="flex items-start gap-2.5 text-muted-foreground">
                              <MapPin className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                              <span>{address}</span>
                            </p>
                          )}
                          {hours && (
                            <p className="flex items-start gap-2.5 text-muted-foreground">
                              <Clock className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                              <span>{hours}</span>
                            </p>
                          )}
                          {!clinic.phone && !clinic.email && !address && !hours && (
                            <p className="text-muted-foreground">
                              Contato e horários ainda não cadastrados pela clínica.
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </>
        )}
      </div>
    </TutorLayout>
  );
}
