import type { ReactNode } from 'react';
import { LogOut, PawPrint } from 'lucide-react';
import { useTutorAuth } from '../../context/TutorAuthContext';

interface TutorLayoutProps {
  children: ReactNode;
}

export function TutorLayout({ children }: TutorLayoutProps) {
  const { logout } = useTutorAuth();

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <header className="sticky top-0 z-10 border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <PawPrint className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="font-heading text-xl font-semibold tracking-[-0.02em] text-foreground">
              VetOS
            </span>
            <span className="rounded-full badge-primary px-2 py-0.5 text-xs font-medium">
              Tutor
            </span>
          </div>
          <button
            type="button"
            onClick={logout}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-[transform,background-color,color] duration-150 ease-out-strong hover:bg-accent hover:text-foreground active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Sair
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
