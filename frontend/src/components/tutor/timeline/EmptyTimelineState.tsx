import { PawPrint } from 'lucide-react';

interface EmptyTimelineStateProps {
  petName: string;
}

export function EmptyTimelineState({ petName }: EmptyTimelineStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/30 px-6 py-16 text-center animate-in fade-in-0 duration-200">
      <div
        className="mb-4 flex h-12 w-12 items-center justify-center rounded-full icon-primary"
        aria-hidden="true"
      >
        <PawPrint className="h-6 w-6" strokeWidth={1.75} />
      </div>
      <h3 className="mb-1.5 font-heading text-base font-semibold tracking-[-0.02em] text-foreground">
        Nenhum evento nesta categoria
      </h3>
      <p className="max-w-[280px] text-sm leading-relaxed text-muted-foreground">
        Não há registros correspondentes ao filtro selecionado para{' '}
        <span className="font-medium text-foreground">{petName}</span>.
      </p>
    </div>
  );
}
