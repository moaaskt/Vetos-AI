import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Building2, PawPrint } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export function Register() {
  const navigate = useNavigate()
  const { register } = useAuth()
  const [clinicName, setClinicName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const user = await register(clinicName, email, password)
      navigate(user?.role === 'SUPERADMIN' ? '/super-admin/dashboard' : '/dashboard')
    } catch {
      setError('Não foi possível cadastrar esta unidade. Verifique se o e-mail já está em uso.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-background px-4 py-10 font-sans text-foreground">
      <section className="w-full max-w-lg">
        <div className="mb-8 flex items-center justify-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <PawPrint className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-heading text-2xl font-semibold tracking-[-0.02em]">VetOS AI</h1>
            <p className="text-sm text-muted-foreground">Criação de ambiente hospitalar</p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-lg border border-border bg-card p-6 sm:p-8"
        >
          <div className="flex items-center gap-3.5 border-b border-border pb-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-heading text-xl font-semibold tracking-[-0.02em] text-foreground">Cadastrar Clínica / Hospital</h2>
              <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">Configure a unidade de atendimento e o primeiro administrador.</p>
            </div>
          </div>

          <div className="space-y-4">
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium text-foreground">Nome da Unidade Veterinária</span>
              <input
                className="w-full rounded-lg border border-input bg-background text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30 px-3.5 py-2.5"
                placeholder="Hospital Veterinário Central"
                value={clinicName}
                onChange={(event) => setClinicName(event.target.value)}
                required
              />
            </label>

            <label className="block space-y-1.5">
              <span className="block text-sm font-medium text-foreground">E-mail do Gestor / Responsável Técnico</span>
              <input
                className="w-full rounded-lg border border-input bg-background text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30 px-3.5 py-2.5"
                type="email"
                placeholder="diretor@hospitalvet.com.br"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoComplete="email"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="block text-sm font-medium text-foreground">Senha de Segurança</span>
              <input
                className="w-full rounded-lg border border-input bg-background text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30 px-3.5 py-2.5"
                type="password"
                placeholder="Mínimo 6 caracteres"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                autoComplete="new-password"
                minLength={6}
              />
            </label>
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-[transform,background-color,border-color,color] duration-150 ease-out-strong active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Configurando ambiente...' : 'Criar Ambiente da Clínica'}
          </button>

          <p className="border-t border-border pt-5 text-center text-sm text-muted-foreground">
            A unidade já possui cadastro?{' '}
            <Link className="font-semibold text-primary underline-offset-4 transition-colors duration-150 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 rounded-sm" to="/login">
              Acessar painel
            </Link>
          </p>
        </form>
      </section>
    </main>
  )
}
