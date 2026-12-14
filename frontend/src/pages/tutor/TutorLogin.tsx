import { useState } from 'react';
import { api } from '../../lib/api';
import { PawPrint } from 'lucide-react';

export function TutorLogin() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    
    try {
      await api.post('/tutor/auth/request-link', { email });
      setSuccess(true);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Ocorreu um erro ao solicitar o acesso.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-background px-4 py-10 font-sans text-foreground">
      <section className="w-full max-w-md">
        <div className="mb-8 flex items-center justify-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <PawPrint className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div>
            <p className="flex items-center gap-2 font-heading text-2xl font-semibold tracking-[-0.02em]">
              VetOS
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-sans text-xs font-medium text-primary">Tutor</span>
            </p>
            <p className="text-sm text-muted-foreground">Portal do tutor</p>
          </div>
        </div>

        <div className="space-y-6 rounded-lg border border-border bg-card p-6 sm:p-8">
          <div className="space-y-1">
            <h1 className="font-heading text-xl font-semibold tracking-[-0.02em] text-foreground">
              Acesso dos Tutores
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Acompanhe a saúde do seu pet de forma simples.
            </p>
          </div>

          {success ? (
            <div role="status" className="rounded-lg border border-primary/30 bg-primary/10 px-4 py-4">
              <h2 className="text-sm font-semibold text-foreground">Verifique seu e-mail</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Enviamos um link de acesso seguro para <strong className="font-semibold text-foreground">{email}</strong>.
                Clique no link para entrar na plataforma.
              </p>
              <button
                type="button"
                onClick={() => setSuccess(false)}
                className="mt-3 rounded-sm text-sm font-semibold text-primary underline-offset-4 transition-colors duration-150 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
              >
                Solicitar com outro e-mail
              </button>
            </div>
          ) : (
            <form className="space-y-5" onSubmit={handleSubmit}>
              <label htmlFor="email" className="block space-y-1.5">
                <span className="block text-sm font-medium text-foreground">
                  Qual o seu e-mail cadastrado na clínica?
                </span>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30 px-3.5 py-2.5"
                  placeholder="voce@email.com"
                />
              </label>

              {error && (
                <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading ? 'Solicitando...' : 'Receber link de acesso seguro'}
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
