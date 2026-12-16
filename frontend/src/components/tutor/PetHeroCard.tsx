import type { TutorPet } from '../../services/api/tutor';

interface PetHeroCardProps {
  pet: TutorPet & {
    sex?: string;
    client?: {
      name: string;
    };
  };
}

// ─── Immutable constant — outside component to avoid re-creation ─────────────
const speciesEmoji: Record<string, string> = {
  Cão: '🐕',
  Gato: '🐈',
  Cachorro: '🐕',
  Dog: '🐕',
  Cat: '🐈',
};

export function PetHeroCard({ pet }: PetHeroCardProps) {
  const avatar = speciesEmoji[pet.species] ?? '🐾';

  return (
    <div className="relative flex flex-col items-center overflow-hidden rounded-lg border border-border bg-card p-6 text-center">
      {/* Avatar Container with future image upload capability */}
      <div className="relative">
        <div
          className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full solid-primary text-5xl"
          aria-hidden="true"
        >
          {avatar}
        </div>
        <div
          className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-border bg-card text-xs font-semibold text-foreground"
          aria-label={pet.sex === 'Fêmea' ? 'Sexo: Fêmea' : pet.sex === 'Macho' ? 'Sexo: Macho' : 'Sexo não informado'}
        >
          {pet.sex === 'Fêmea' ? '♀' : pet.sex === 'Macho' ? '♂' : '🐾'}
        </div>
      </div>

      {/* Pet Identity */}
      <h1 className="mt-4 font-heading text-2xl font-semibold leading-tight tracking-[-0.02em] text-foreground">
        {pet.name}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {pet.species}{pet.breed ? ` · ${pet.breed}` : ''}
      </p>

      <div className="my-4 w-full border-t border-border" />

      {/* Pet metadata rows */}
      <dl className="w-full space-y-3 text-left text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Idade</dt>
          <dd className="font-medium tabular-nums text-foreground">
            {pet.age ? `${pet.age} ano${pet.age !== 1 ? 's' : ''}` : 'Não informada'}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Tutor</dt>
          <dd className="font-medium text-foreground">
            {pet.client?.name || 'Carregando...'}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Clínica</dt>
          <dd className="max-w-[180px] truncate text-right font-medium text-foreground">
            {pet.clinic?.name || 'Não cadastrada'}
          </dd>
        </div>
      </dl>
    </div>
  );
}
