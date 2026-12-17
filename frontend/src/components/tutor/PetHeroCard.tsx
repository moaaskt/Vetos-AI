import { PawPrint } from 'lucide-react';
import { PetAvatar } from '../PetAvatar';
import { ClinicLogo } from './ClinicLogo';
import type { TutorPetDetails } from '../../services/api/tutor';

interface PetHeroCardProps {
  pet: TutorPetDetails;
}

export function PetHeroCard({ pet }: PetHeroCardProps) {
  return (
    <div className="relative flex flex-col items-center overflow-hidden rounded-lg border border-border bg-card p-6 text-center">
      <div className="relative">
        <PetAvatar
          petId={pet.id}
          name={pet.name}
          hasPhoto={pet.hasPhoto}
          photoSource="tutor"
          className="h-24 w-24 rounded-full"
          textClassName="text-3xl"
        />
        <div
          className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-border bg-card"
          aria-hidden="true"
        >
          <PawPrint className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
        </div>
      </div>

      <h1 className="mt-4 max-w-full break-words font-heading text-2xl font-semibold leading-tight tracking-[-0.02em] text-foreground">
        {pet.name}
      </h1>
      <p className="mt-1 max-w-full break-words text-sm text-muted-foreground">
        {pet.species}
        {pet.breed ? ` · ${pet.breed}` : ''}
      </p>

      <div className="my-4 w-full border-t border-border" />

      <dl className="w-full space-y-3 text-left text-sm">
        <div className="flex justify-between gap-4">
          <dt className="shrink-0 text-muted-foreground">Idade</dt>
          <dd className="min-w-0 text-right font-medium tabular-nums text-foreground">
            {pet.age != null ? `${pet.age} ano${pet.age !== 1 ? 's' : ''}` : 'Não informada'}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="shrink-0 text-muted-foreground">Tutor</dt>
          <dd className="min-w-0 break-words text-right font-medium text-foreground">
            {pet.client?.name || 'Não informado'}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="shrink-0 text-muted-foreground">Clínica</dt>
          <dd className="flex min-w-0 items-center justify-end gap-2 font-medium text-foreground">
            {pet.clinic && (
              <ClinicLogo
                clinicId={pet.clinic.id}
                name={pet.clinic.name}
                hasLogo={pet.clinic.hasLogo}
                className="h-6 w-6 rounded-md"
                textClassName="text-[11px]"
              />
            )}
            <span className="truncate" title={pet.clinic?.name || undefined}>
              {pet.clinic?.name || 'Não cadastrada'}
            </span>
          </dd>
        </div>
      </dl>
    </div>
  );
}
