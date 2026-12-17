import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ChevronRight, PawPrint } from 'lucide-react';
import { TutorLayout } from '../../components/tutor/TutorLayout';
import { PetAvatar } from '../../components/PetAvatar';
import { ClinicLogo } from '../../components/tutor/ClinicLogo';
import { tutorApi } from '../../services/api/tutor';
import type { TutorPet, TutorProfile } from '../../services/api/tutor';

export function TutorDashboard() {
  const [profile, setProfile] = useState<TutorProfile | null>(null);
  const [pets, setPets] = useState<TutorPet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(() => {
    return Promise.all([tutorApi.getProfile(), tutorApi.getPets()])
      .then(([profileData, petsData]) => {
        setProfile(profileData);
        setPets(petsData);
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

  return (
    <TutorLayout>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div aria-busy="true" aria-label="Carregando seus pets">
            <div className="space-y-2 border-b border-border pb-5 animate-pulse">
              <div className="h-7 w-48 max-w-full rounded-lg bg-muted" />
              <div className="h-4 w-64 max-w-full rounded bg-muted" />
            </div>
            <div className="mt-8 space-y-px overflow-hidden rounded-lg border border-border bg-card animate-pulse">
              {[1, 2].map((item) => (
                <div key={item} className="flex min-h-16 items-center gap-4 px-5 py-4">
                  <div className="h-10 w-10 shrink-0 rounded-lg bg-muted" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="h-4 w-32 max-w-full rounded bg-muted" />
                    <div className="h-3 w-48 max-w-full rounded bg-muted" />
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
              <h1 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground">
                {firstName ? `Olá, ${firstName}` : 'Olá'}
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Bem-vindo ao Portal do Tutor VetOS.
              </p>
            </header>

            <h2 className="mb-4 mt-8 font-heading text-lg font-semibold tracking-[-0.02em] text-foreground">
              Meus Pets
            </h2>

            {pets.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
                <div
                  className="mb-4 flex h-12 w-12 items-center justify-center rounded-full icon-primary"
                  aria-hidden="true"
                >
                  <PawPrint className="h-6 w-6" strokeWidth={1.75} />
                </div>
                <p className="text-sm font-semibold text-foreground">Nenhum pet encontrado</p>
                <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
                  Se o seu pet já é atendido em uma clínica VetOS, confirme com a clínica se o
                  e-mail cadastrado é o mesmo usado neste acesso.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
                {pets.map((pet) => (
                  <li key={pet.id}>
                    <Link
                      to={`/tutor/pets/${pet.id}`}
                      className="group flex min-h-16 items-center gap-4 px-5 py-4 transition-[background-color,transform] duration-150 ease-out-strong hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70 active:scale-[0.99]"
                    >
                      <PetAvatar
                        petId={pet.id}
                        name={pet.name}
                        hasPhoto={pet.hasPhoto}
                        photoSource="tutor"
                        className="h-10 w-10 rounded-lg"
                        textClassName="text-sm"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-foreground transition-colors duration-150 group-hover:text-primary">
                          {pet.name}
                        </span>
                        <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                          {pet.breed || pet.species}
                          {pet.clinic?.name ? ` • ${pet.clinic.name}` : ''}
                        </span>
                      </span>
                      {pet.clinic && (
                        <ClinicLogo
                          clinicId={pet.clinic.id}
                          name={pet.clinic.name}
                          hasLogo={pet.clinic.hasLogo}
                          className="h-8 w-8 rounded-md"
                          textClassName="text-xs"
                        />
                      )}
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-muted-foreground transition-[color,transform] duration-150 ease-out-strong group-hover:translate-x-0.5 group-hover:text-primary"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </TutorLayout>
  );
}
