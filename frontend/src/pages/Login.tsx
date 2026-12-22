import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Building2, HeartHandshake, PawPrint } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { tutorApi } from '../services/api/tutor'
import {
  TUTOR_ACCESS_TOKEN_KEY,
  TUTOR_DATA_KEY,
  TUTOR_REFRESH_TOKEN_KEY,
} from '../lib/session'

const DEMO_PASSWORD = 'Senha123!'

// Sem botão SuperAdmin: a conta da plataforma não é demo pública
// (decisão do Moacir na preparação da rotação de segredos, 2026-12-21).
const demoAccounts = [
  { label: 'Clínica Alfa', detail: 'Admin', email: 'admin@alfa.com', icon: Building2 },
  { label: 'Clínica Beta', detail: 'Admin', email: 'admin@beta.com', icon: Building2 },
]

export function Login() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const user = await login(email, password)
      navigate(user?.role === 'SUPERADMIN' ? '/super-admin/dashboard' : '/dashboard')
    } catch {
      setError('E-mail ou senha inválidos. Por favor, verifique suas credenciais.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleQuickLogin(targetEmail: string) {
    setError('')
    setIsSubmitting(true)
    setEmail(targetEmail)
    setPassword(DEMO_PASSWORD)
    try {
      const user = await login(targetEmail, DEMO_PASSWORD)
      navigate(user?.role === 'SUPERADMIN' ? '/super-admin/dashboard' : '/dashboard')
    } catch {
      setError('Erro na autenticação rápida demo.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleTutorDemoLogin() {
    setError('')
    setIsSubmitting(true)
    try {
      // Sessão real do tutor demo (backend designa o tutor; sem parâmetros).
      // A tela /login não vive no TutorAuthProvider, então grava a sessão
      // nas mesmas chaves que ele lê ao montar em /tutor.
      const session = await tutorApi.demoSession()
      localStorage.setItem(TUTOR_ACCESS_TOKEN_KEY, session.accessToken)
      localStorage.setItem(TUTOR_REFRESH_TOKEN_KEY, session.refreshToken)
      localStorage.setItem(TUTOR_DATA_KEY, JSON.stringify(session.tutor))
      navigate('/tutor')
    } catch {
      setError('Erro ao abrir a demonstração do tutor.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const inputClassName =
    'w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-out-strong placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/30'

  return (
    <main className="grid min-h-screen place-items-center bg-background px-4 py-10 font-sans text-foreground">
      <section className="w-full max-w-md">
        <div className="mb-8 flex items-center justify-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <PawPrint className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-[-0.02em]">VetOS AI</h1>
            <p className="text-sm text-muted-foreground">Gestão clínica veterinária</p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-lg border border-border bg-card p-6 sm:p-8"
        >
          <div className="space-y-1">
            <h2 className="font-heading text-xl font-semibold tracking-[-0.02em] text-foreground">
              Entrar na sua clínica
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Acesse agenda, prontuários e pacientes da sua unidade.
            </p>
          </div>

          <div className="space-y-4">
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium text-foreground">E-mail</span>
              <input
                className={inputClassName}
                type="email"
                placeholder="medico@clinica.com.br"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoComplete="email"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="block text-sm font-medium text-foreground">Senha</span>
              <input
                className={inputClassName}
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                autoComplete="current-password"
              />
            </label>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border alert-danger px-4 py-3 text-sm font-medium"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-[transform,background-color] duration-150 ease-out-strong hover:bg-primary/90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Entrando…' : 'Entrar'}
          </button>

          <div className="space-y-3 border-t border-border pt-5">
            <div className="space-y-0.5 text-center">
              <p className="text-sm font-medium text-foreground">Só quer conhecer o sistema?</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Projeto de portfólio: entre com uma conta de demonstração, com dados fictícios,
                sem precisar cadastrar nada.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {demoAccounts.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleQuickLogin(account.email)}
                  className="flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg border border-border bg-background px-2 py-2 text-xs font-semibold text-foreground transition-[transform,background-color,border-color] duration-150 ease-out-strong hover:border-primary/40 hover:bg-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:opacity-50"
                >
                  <span className="flex items-center gap-1.5">
                    <account.icon className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />
                    {account.label}
                  </span>
                  <span className="font-normal text-muted-foreground">{account.detail}</span>
                </button>
              ))}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleTutorDemoLogin}
                className="col-span-2 flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg border border-border bg-background px-2 py-2 text-xs font-semibold text-foreground transition-[transform,background-color,border-color] duration-150 ease-out-strong hover:border-primary/40 hover:bg-accent active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:opacity-50"
              >
                <span className="flex items-center gap-1.5">
                  <HeartHandshake className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />
                  Tutor
                </span>
                <span className="font-normal text-muted-foreground">Área do tutor e pets</span>
              </button>
            </div>
          </div>

          <p className="border-t border-border pt-5 text-center text-sm text-muted-foreground">
            Nova clínica parceira?{' '}
            <Link
              className="font-semibold text-primary underline-offset-4 transition-colors hover:underline"
              to="/register"
            >
              Cadastre sua unidade
            </Link>
          </p>
        </form>
      </section>
    </main>
  )
}
