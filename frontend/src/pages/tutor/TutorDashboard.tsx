import { useEffect, useState } from 'react';
import { TutorLayout } from '../../components/tutor/TutorLayout';
import { tutorApi } from '../../services/api/tutor';
import type { TutorPet, TutorProfile } from '../../services/api/tutor';
import { Link } from 'react-router-dom';
import { ChevronRight, PawPrint } from 'lucide-react';

export function TutorDashboard() {
  const [profile, setProfile] = useState<TutorProfile | null>(null);
  const [pets, setPets] = useState<TutorPet[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [profileData, petsData] = await Promise.all([
          tutorApi.getProfile(),
          tutorApi.getPets(),
        ]);
        setProfile(profileData);
        setPets(petsData);
      } catch (error) {
        console.error('Error fetching tutor data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  return (
    <TutorLayout>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="py-12 text-center text-sm text-muted-foreground" aria-busy="true">Carregando...</div>
        ) : (
          <>
            <header className="border-b border-border pb-5">
              <h1 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground">
                Olá, {profile?.name}
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Bem-vindo ao Portal do Tutor VetOS.
              </p>
            </header>

            <h2 className="mb-4 mt-8 font-heading text-lg font-semibold tracking-[-0.02em] text-foreground">Meus Pets</h2>

            {pets.length === 0 ? (
              <div className="rounded-lg border border-border bg-card px-6 py-12 text-center text-sm leading-relaxed text-muted-foreground">
                Nenhum pet encontrado.
              </div>
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
                {pets.map((pet) => (
                  <li key={pet.id}>
                    <Link
                      to={`/tutor/pets/${pet.id}`}
                      className="group flex min-h-16 items-center gap-4 px-5 py-4 transition-[background-color,transform] duration-150 ease-out-strong hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70 active:scale-[0.99]"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <PawPrint className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-foreground transition-colors duration-150 group-hover:text-primary">{pet.name}</span>
                        <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                          {pet.breed || pet.species} • {pet.clinic.name}
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-[color,transform] duration-150 ease-out-strong group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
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
