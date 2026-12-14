import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'framer-motion'
import {
  ArrowRight,
  CalendarDays,
  Check,
  Copy,
  ExternalLink,
  FileSignature,
  Menu,
  Moon,
  PawPrint,
  Sun,
  Syringe,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'

/*
 * Landing page — refinamento dentro da identidade "The Clinical Sanctuary".
 * Superfícies planas (borda OU sombra, nunca os dois), teal cirúrgico,
 * sem enfeite decorativo. Motion curta com
 * ease-out forte e press feedback, respeitando prefers-reduced-motion.
 */

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'

const pressable = `transition-[transform,background-color,border-color,color] duration-150 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] ${focusRing}`

const btnPrimary = `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 ${pressable}`
const btnSecondary = `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground hover:border-primary/50 hover:text-primary ${pressable}`
const navLink = `inline-flex min-h-11 items-center rounded-lg px-1 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground ${focusRing}`

function useRiseVariants(): Variants {
  const reduceMotion = useReducedMotion()
  return {
    hidden: { opacity: 0, y: reduceMotion ? 0 : 16 },
    visible: (delay: number = 0) => ({
      opacity: 1,
      y: 0,
      transition: {
        duration: reduceMotion ? 0.01 : 0.36,
        delay: reduceMotion ? 0 : delay,
        ease: EASE_OUT,
      },
    }),
  }
}

function Rise({
  children,
  className,
  delay = 0,
  asListItem = false,
}: {
  children: ReactNode
  className?: string
  delay?: number
  asListItem?: boolean
}) {
  const variants = useRiseVariants()
  const Component = asListItem ? motion.li : motion.div
  return (
    <Component
      className={className}
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-80px' }}
      custom={delay}
    >
      {children}
    </Component>
  )
}

const trustItems = [
  {
    title: 'Prontuário unificado',
    detail: 'Consultas, exames, peso e vacinas no mesmo histórico.',
  },
  {
    title: 'Lembretes automáticos',
    detail: 'Vacinas e retornos avisados sem depender da memória da equipe.',
  },
  {
    title: 'Aceite digital do tutor',
    detail: 'Termos assinados online, com registro de quem assinou e quando.',
  },
  {
    title: 'Acesso por perfil',
    detail: 'Recepção, equipe clínica, gestão e tutor veem o que precisam.',
  },
]

const features = [
  {
    title: 'Prontuário que conta a história do paciente',
    description:
      'Cada atendimento entra numa linha do tempo única: consultas, procedimentos, exames, histórico de peso e alertas de alergia em destaque. Quem atende encontra o contexto em segundos, sem caçar ficha em três lugares.',
    points: ['Alertas de alergia com cor e texto', 'Prescrições com QR Code de validação'],
  },
  {
    title: 'Agenda do dia sem ruído',
    description:
      'Consultas, retornos e procedimentos organizados por dia e por profissional, para a recepção enxergar a fila real da clínica e remarcar sem perder o histórico do paciente.',
    points: ['Visão diária e semanal', 'Remarcação mantendo o vínculo com o prontuário'],
  },
  {
    title: 'Vacinas e lembretes que se cuidam sozinhos',
    description:
      'O sistema calcula as próximas doses e avisa o tutor antes do vencimento. A equipe só acompanha quem confirmou e quem precisa de um segundo contato.',
    points: ['Protocolos vacinais configuráveis', 'Avisos antes do vencimento da dose'],
  },
  {
    title: 'Aceite digital, sem papel na recepção',
    description:
      'Termos de consentimento e internação são enviados ao tutor, que lê e assina pelo celular. A clínica guarda o documento com trilha de auditoria completa.',
    points: ['Assinatura pelo celular do tutor', 'Registro de data, hora e origem da assinatura'],
  },
  {
    title: 'Cada clínica no seu espaço',
    description:
      'Os dados de uma clínica nunca se misturam com os de outra. Perfis de acesso separam o que recepção, veterinários, gestão e tutores podem ver e fazer.',
    points: ['Isolamento de dados entre clínicas', 'Perfis para equipe, gestão e tutor'],
  },
  {
    title: 'Números para decidir, não para enfeitar',
    description:
      'Atendimentos, pacientes ativos e movimentação da clínica em relatórios diretos, para o gestor entender a operação sem montar planilha no fim do mês.',
    points: ['Painel de indicadores da operação', 'Histórico para comparar períodos'],
  },
]

const daySteps = [
  {
    title: 'A consulta é agendada',
    detail: 'A recepção marca o horário e o paciente já entra na fila do dia.',
  },
  {
    title: 'O atendimento vai para o prontuário',
    detail: 'Evolução, prescrição e vacinas registradas durante a consulta.',
  },
  {
    title: 'O tutor recebe os lembretes',
    detail: 'Retorno e próxima dose avisados automaticamente, sem ligação manual.',
  },
  {
    title: 'O tutor acompanha e assina',
    detail: 'Documentos e termos resolvidos pelo portal, sem voltar à clínica.',
  },
]

const plans = [
  {
    name: 'Starter',
    description: 'Para consultórios veterinários autônomos e atendimentos individuais.',
    price: 'R$ 99',
    period: '/mês',
    featured: false,
    cta: 'Começar no Starter',
    items: [
      <>Até <strong className="font-semibold text-foreground">3 membros</strong> de equipe</>,
      <>Até <strong className="font-semibold text-foreground">150 notificações</strong>/mês</>,
      <><strong className="font-semibold text-foreground">1 GB</strong> de armazenamento clínico</>,
      <>Prontuário eletrônico completo</>,
      <>Agenda diária e semanal</>,
    ],
  },
  {
    name: 'Professional',
    description: 'Para clínicas com equipe médica estruturada e alto fluxo diário.',
    price: 'R$ 199',
    period: '/mês',
    featured: true,
    cta: 'Assinar Professional',
    items: [
      <>Até <strong className="font-semibold text-foreground">10 membros</strong> de equipe</>,
      <>Até <strong className="font-semibold text-foreground">1.000 notificações</strong>/mês</>,
      <><strong className="font-semibold text-foreground">10 GB</strong> de armazenamento clínico</>,
      <><strong className="font-semibold text-foreground">Aceite &amp; Assinatura Digital</strong> do Tutor</>,
      <>Lembretes automáticos por E-mail</>,
      <>Painel de Analytics &amp; Métricas</>,
    ],
  },
  {
    name: 'Enterprise',
    description: 'Para redes hospitalares 24h e operações com múltiplas unidades.',
    price: 'Personalizado',
    period: null,
    featured: false,
    cta: 'Falar com Especialista',
    items: [
      <>Membros de equipe <strong className="font-semibold text-foreground">ilimitados</strong></>,
      <>Notificações e automações ilimitadas</>,
      <><strong className="font-semibold text-foreground">100 GB+</strong> de armazenamento dedicado</>,
      <>Suporte prioritário 24/7 com SLA</>,
      <>Múltiplas unidades integradas</>,
    ],
  },
]

const demoAccounts = [
  {
    role: 'Admin da Clínica',
    detail: 'Agenda, prontuários, pacientes e equipe de uma clínica.',
    email: 'admin@alfa.com',
  },
  {
    role: 'SuperAdmin',
    detail: 'Visão global da plataforma e das clínicas cadastradas.',
    email: 'superadmin@vetos.ai',
  },
]

const DEMO_PASSWORD = 'Senha123!'

export function LandingPage() {
  const { isAuthenticated, user } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const reduceMotion = useReducedMotion()
  const rise = useRiseVariants()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const copyTimer = useRef<number | null>(null)

  const dashboardUrl = user?.role === 'SUPERADMIN' ? '/super-admin/dashboard' : '/dashboard'

  useEffect(() => {
    return () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current)
    }
  }, [])

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      // Sem acesso à área de transferência, o valor continua visível para copiar à mão.
    }
    setCopied(key)
    if (copyTimer.current) window.clearTimeout(copyTimer.current)
    copyTimer.current = window.setTimeout(() => setCopied(null), 2400)
  }

  const copiedMessage =
    copied === 'password'
      ? 'Senha da demonstração copiada.'
      : copied
        ? `E-mail ${copied} copiado.`
        : null

  return (
    <div className="min-h-screen overflow-x-hidden bg-background font-sans text-foreground selection:bg-primary/25 selection:text-foreground">
      {/* ─── Header ─────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className={`flex items-center gap-2.5 rounded-lg ${focusRing}`} aria-label="VetOS AI — início">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <PawPrint className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block font-heading text-lg font-bold tracking-[-0.02em]">
                VetOS <span className="text-primary">AI</span>
              </span>
              <span className="hidden text-xs text-muted-foreground sm:block">
                Gestão clínica veterinária
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-7 lg:flex" aria-label="Navegação principal">
            <a href="#recursos" className={navLink}>Recursos</a>
            <a href="#como-funciona" className={navLink}>Como funciona</a>
            <a href="#planos" className={navLink}>Planos</a>
            <a href="#demonstracao" className={navLink}>Demonstração</a>
            <Link to="/tutor/login" className={navLink}>Portal do Tutor</Link>
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            <button
              type="button"
              onClick={toggleTheme}
              className={`flex h-11 w-11 items-center justify-center rounded-lg border border-border text-muted-foreground hover:border-primary/50 hover:text-foreground ${pressable}`}
              aria-label={theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
            {isAuthenticated ? (
              <Link to={dashboardUrl} className={btnPrimary}>
                Acessar o painel
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link to="/login" className={`${navLink} px-3`}>Entrar</Link>
                <Link to="/register" className={btnPrimary}>Criar conta</Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={toggleTheme}
              className={`flex h-11 w-11 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground ${pressable}`}
              aria-label={theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className={`flex h-11 w-11 items-center justify-center rounded-lg border border-border text-foreground ${pressable}`}
              aria-expanded={mobileMenuOpen}
              aria-controls="menu-mobile"
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {mobileMenuOpen && (
            <motion.div
              id="menu-mobile"
              initial={{ opacity: 0, y: reduceMotion ? 0 : -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduceMotion ? 0 : -6 }}
              transition={{ duration: reduceMotion ? 0.01 : 0.18, ease: EASE_OUT }}
              className="border-t border-border bg-background px-4 pb-5 pt-2 sm:px-6 lg:hidden"
            >
              <nav className="flex flex-col" aria-label="Navegação móvel">
                {[
                  ['#recursos', 'Recursos'],
                  ['#como-funciona', 'Como funciona'],
                  ['#planos', 'Planos'],
                  ['#demonstracao', 'Demonstração'],
                ].map(([href, label]) => (
                  <a
                    key={href}
                    href={href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex min-h-11 items-center border-b border-border text-sm font-medium text-foreground ${focusRing}`}
                  >
                    {label}
                  </a>
                ))}
                <Link
                  to="/tutor/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex min-h-11 items-center border-b border-border text-sm font-medium text-foreground ${focusRing}`}
                >
                  Portal do Tutor
                </Link>
              </nav>
              <div className="mt-4 flex flex-col gap-2">
                {isAuthenticated ? (
                  <Link to={dashboardUrl} className={btnPrimary} onClick={() => setMobileMenuOpen(false)}>
                    Acessar o painel
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                ) : (
                  <>
                    <Link to="/register" className={btnPrimary} onClick={() => setMobileMenuOpen(false)}>
                      Criar conta
                    </Link>
                    <Link to="/login" className={btnSecondary} onClick={() => setMobileMenuOpen(false)}>
                      Entrar
                    </Link>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main>
        {/* ─── Hero ─────────────────────────────────────────────────────── */}
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:pb-24 lg:pt-20">
          <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-6 lg:pt-6">
              <motion.h1
                variants={rise}
                initial="hidden"
                animate="visible"
                custom={0}
                className="max-w-xl text-balance font-heading text-4xl font-bold leading-[1.08] tracking-[-0.02em] sm:text-5xl lg:text-6xl"
              >
                Menos papelada. Mais tempo cuidando dos pacientes.
              </motion.h1>
              <motion.p
                variants={rise}
                initial="hidden"
                animate="visible"
                custom={0.05}
                className="mt-6 max-w-[52ch] text-base leading-relaxed text-muted-foreground sm:text-lg"
              >
                Agenda, prontuário, vacinas, lembretes ao tutor e aceite digital numa rotina
                só — para a equipe parar de trocar de sistema no meio do atendimento e o
                histórico de cada paciente ficar a um clique de distância.
              </motion.p>
              <motion.div
                variants={rise}
                initial="hidden"
                animate="visible"
                custom={0.1}
                className="mt-8 flex flex-col gap-3 sm:flex-row"
              >
                <Link to="/register" className={`${btnPrimary} px-6 py-3`}>
                  Criar conta da clínica
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
                <a href="#demonstracao" className={`${btnSecondary} px-6 py-3`}>
                  Ver a demonstração
                </a>
              </motion.div>
              <motion.p
                variants={rise}
                initial="hidden"
                animate="visible"
                custom={0.15}
                className="mt-5 text-sm text-muted-foreground"
              >
                Projeto de portfólio com ambiente de demonstração aberto e dados fictícios —
                entre e explore como uma clínica de verdade usaria.
              </motion.p>
            </div>

            <motion.figure
              variants={rise}
              initial="hidden"
              animate="visible"
              custom={0.1}
              className="lg:col-span-6"
            >
              <img
                src="/hero-vetos.png"
                alt="Veterinária examinando um cachorro sobre a mesa de atendimento da clínica"
                className="aspect-[4/3] w-full rounded-lg border border-border object-cover"
                loading="eager"
              />
              <figcaption className="relative z-10 mx-4 -mt-12 rounded-lg border border-border bg-card p-5 sm:mx-8">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-heading text-base font-bold tracking-[-0.02em]">
                    Pipoca <span className="font-sans text-sm font-normal text-muted-foreground">· SRD, 3 anos, 16,4 kg</span>
                  </p>
                  <p className="text-xs text-muted-foreground">Exemplo ilustrativo, dados fictícios</p>
                </div>
                <dl className="mt-4 divide-y divide-border text-sm">
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="flex items-center gap-2 text-muted-foreground">
                      <Syringe className="h-4 w-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                      Vacinas
                    </dt>
                    <dd className="font-medium">Em dia — V10 e antirrábica</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="flex items-center gap-2 text-muted-foreground">
                      <FileSignature className="h-4 w-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                      Termo de internação
                    </dt>
                    <dd className="font-medium">Assinado pela tutora</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="flex items-center gap-2 text-muted-foreground">
                      <CalendarDays className="h-4 w-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                      Próximo passo
                    </dt>
                    <dd className="font-medium">Retorno agendado, tutor avisado</dd>
                  </div>
                </dl>
              </figcaption>
            </motion.figure>
          </div>
        </section>

        {/* ─── Faixa de confiança ───────────────────────────────────────── */}
        <section aria-label="Resumo do que o VetOS AI faz" className="border-y border-border bg-card">
          <div className="mx-auto grid max-w-7xl grid-cols-1 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
            {trustItems.map((item, index) => (
              <div
                key={item.title}
                className={`py-6 sm:px-6 ${index > 0 ? 'border-t border-border sm:border-t-0' : ''} ${
                  index % 2 === 1 ? 'sm:border-l sm:border-border' : ''
                } ${index > 1 ? 'sm:border-t lg:border-t-0' : ''} ${index > 0 ? 'lg:border-l lg:border-border' : ''} ${
                  index === 0 ? 'sm:pl-0 lg:pl-0' : ''
                }`}
              >
                <p className="font-heading text-base font-bold tracking-[-0.02em]">{item.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ─── Recursos ─────────────────────────────────────────────────── */}
        <section id="recursos" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <Rise className="max-w-2xl">
            <h2 className="text-balance font-heading text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
              Feito para a rotina real de uma clínica
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Cada recurso existe para tirar um atrito concreto do dia: a ficha que some, o
              retorno que ninguém lembrou de avisar, o termo que ficou esperando assinatura
              na recepção.
            </p>
          </Rise>

          <div className="mt-12 border-t border-border">
            {features.map((feature, index) => (
              <Rise key={feature.title} delay={Math.min(index, 3) * 0.04}>
                <article className="grid gap-4 border-b border-border py-8 md:grid-cols-12 md:gap-8">
                  <h3 className="text-balance font-heading text-xl font-bold tracking-[-0.02em] md:col-span-4">
                    {feature.title}
                  </h3>
                  <p className="max-w-[62ch] leading-relaxed text-muted-foreground md:col-span-5">
                    {feature.description}
                  </p>
                  <ul className="space-y-2 text-sm md:col-span-3">
                    {feature.points.map((point) => (
                      <li key={point} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2} aria-hidden="true" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              </Rise>
            ))}
          </div>
        </section>

        {/* ─── Como funciona ────────────────────────────────────────────── */}
        <section id="como-funciona" className="scroll-mt-20 border-y border-border bg-card">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <Rise className="max-w-2xl">
              <h2 className="text-balance font-heading text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
                Do agendamento ao retorno, sem retrabalho
              </h2>
              <p className="mt-4 leading-relaxed text-muted-foreground">
                A sequência abaixo é o caminho que cada paciente percorre no sistema — e onde
                a equipe deixa de fazer trabalho manual.
              </p>
            </Rise>
            <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
              {daySteps.map((step, index) => (
                <Rise key={step.title} delay={index * 0.05} asListItem className="border-t-2 border-primary/70 pt-4">
                  <p className="text-sm font-semibold tabular-nums text-primary">
                    Passo {index + 1}
                  </p>
                  <h3 className="mt-2 font-heading text-lg font-bold tracking-[-0.02em]">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.detail}</p>
                </Rise>
              ))}
            </ol>
          </div>
        </section>

        {/* ─── Planos ───────────────────────────────────────────────────── */}
        <section id="planos" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <Rise className="max-w-2xl">
            <h2 className="text-balance font-heading text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
              Preços claros para cada tamanho de clínica
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Escolha o plano ideal para a fase da sua clínica. Migração simples, sem perda
              de dados históricos.
            </p>
          </Rise>

          <div className="mt-12 grid items-stretch gap-6 md:grid-cols-3">
            {plans.map((plan, index) => (
              <Rise key={plan.name} delay={index * 0.05} className="h-full">
                <article
                  className={`flex h-full flex-col rounded-lg bg-card p-7 ${
                    plan.featured ? 'border-2 border-primary' : 'border border-border'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-heading text-xl font-bold tracking-[-0.02em]">{plan.name}</h3>
                    {plan.featured && (
                      <span className="rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">
                        Mais escolhido
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{plan.description}</p>
                  <p className="mt-6 flex items-baseline gap-1">
                    <span className="font-heading text-4xl font-bold tabular-nums tracking-[-0.02em]">
                      {plan.price}
                    </span>
                    {plan.period && <span className="text-sm text-muted-foreground">{plan.period}</span>}
                  </p>
                  <ul className="mt-7 flex-1 space-y-3 border-t border-border pt-6 text-sm text-muted-foreground">
                    {plan.items.map((item, itemIndex) => (
                      <li key={itemIndex} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2} aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    to="/register"
                    className={`${plan.featured ? btnPrimary : btnSecondary} mt-8 w-full py-3`}
                  >
                    {plan.cta}
                  </Link>
                </article>
              </Rise>
            ))}
          </div>
        </section>

        {/* ─── Demonstração (portfólio) ─────────────────────────────────── */}
        <section id="demonstracao" className="scroll-mt-20 border-y border-border bg-card">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
            <Rise className="lg:col-span-5">
              <h2 className="text-balance font-heading text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
                Explore a demonstração, sem cadastro
              </h2>
              <p className="mt-4 max-w-[52ch] leading-relaxed text-muted-foreground">
                O VetOS AI é um projeto de portfólio, então o ambiente de demonstração é
                aberto de propósito: entre com um dos perfis abaixo e veja a plataforma
                funcionando por dentro. Todos os dados são fictícios — não cadastre
                informações reais.
              </p>
              <Link to="/login" className={`${btnPrimary} mt-7 px-6 py-3`}>
                Entrar na demonstração
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <p className="mt-4 text-sm text-muted-foreground">
                Na tela de login também há acesso rápido com um clique para cada perfil.
              </p>
            </Rise>

            <Rise delay={0.05} className="lg:col-span-7">
              <div className="rounded-lg border border-border bg-background">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-5 py-4">
                  <h3 className="font-heading text-base font-bold tracking-[-0.02em]">
                    Contas de demonstração
                  </h3>
                  <p className="text-xs text-muted-foreground">Ambiente de portfólio · dados fictícios</p>
                </div>
                <ul className="divide-y divide-border">
                  {demoAccounts.map((account) => (
                    <li key={account.email} className="px-5 py-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-semibold">{account.role}</p>
                        <p className="text-sm text-muted-foreground">{account.detail}</p>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <code className="rounded-md bg-secondary px-2.5 py-1.5 font-mono text-sm text-foreground">
                          {account.email}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyValue(account.email, account.email)}
                          className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-sm font-medium text-foreground hover:border-primary/50 hover:text-primary ${pressable}`}
                          aria-label={`Copiar e-mail do perfil ${account.role}`}
                        >
                          {copied === account.email ? (
                            <Check className="h-4 w-4 text-primary" strokeWidth={2} aria-hidden="true" />
                          ) : (
                            <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          )}
                          {copied === account.email ? 'Copiado' : 'Copiar e-mail'}
                        </button>
                      </div>
                    </li>
                  ))}
                  <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
                    <p className="text-sm text-muted-foreground">
                      Senha dos dois perfis:{' '}
                      <code className="rounded-md bg-secondary px-2.5 py-1.5 font-mono text-sm font-medium text-foreground">
                        {DEMO_PASSWORD}
                      </code>
                    </p>
                    <button
                      type="button"
                      onClick={() => copyValue('password', DEMO_PASSWORD)}
                      className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-sm font-medium text-foreground hover:border-primary/50 hover:text-primary ${pressable}`}
                      aria-label="Copiar senha da demonstração"
                    >
                      {copied === 'password' ? (
                        <Check className="h-4 w-4 text-primary" strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      )}
                      {copied === 'password' ? 'Copiada' : 'Copiar senha'}
                    </button>
                  </li>
                </ul>
                <p aria-live="polite" className="min-h-6 px-5 pb-4 text-sm font-medium text-primary">
                  {copiedMessage}
                </p>
              </div>
            </Rise>
          </div>
        </section>

        {/* ─── CTA final ────────────────────────────────────────────────── */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <Rise className="max-w-2xl">
            <h2 className="text-balance font-heading text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
              Pronto para organizar a rotina da sua clínica?
            </h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Crie a conta da clínica e comece pelo básico: agenda, pacientes e prontuário.
              O restante entra no seu ritmo.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link to="/register" className={`${btnPrimary} px-6 py-3`}>
                Criar conta da clínica
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <a href="#planos" className={`${btnSecondary} px-6 py-3`}>
                Comparar planos
              </a>
            </div>
          </Rise>
        </section>
      </main>

      {/* ─── Footer ─────────────────────────────────────────────────────── */}
      <footer className="border-t border-border">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <Link to="/" className={`inline-flex items-center gap-2.5 rounded-lg ${focusRing}`} aria-label="VetOS AI — início">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <PawPrint className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="font-heading text-lg font-bold tracking-[-0.02em]">
                  VetOS <span className="text-primary">AI</span>
                </span>
              </Link>
              <p className="mt-4 max-w-[42ch] text-sm leading-relaxed text-muted-foreground">
                Gestão clínica veterinária com prontuário unificado, lembretes automáticos e
                aceite digital do tutor. Projeto de portfólio com demonstração aberta.
              </p>
              <p className="mt-4 text-sm text-muted-foreground">
                © {new Date().getFullYear()} VetOS AI. Todos os direitos reservados.
              </p>
            </div>

            <nav className="md:col-span-2" aria-label="Produto">
              <h3 className="font-heading text-sm font-bold tracking-[-0.02em]">Produto</h3>
              <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                <li><a href="#recursos" className={`${navLink} min-h-10`}>Recursos</a></li>
                <li><a href="#como-funciona" className={`${navLink} min-h-10`}>Como funciona</a></li>
                <li><a href="#planos" className={`${navLink} min-h-10`}>Planos</a></li>
                <li><a href="#demonstracao" className={`${navLink} min-h-10`}>Demonstração</a></li>
              </ul>
            </nav>

            <nav className="md:col-span-2" aria-label="Acesso">
              <h3 className="font-heading text-sm font-bold tracking-[-0.02em]">Acesso</h3>
              <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                <li><Link to="/login" className={`${navLink} min-h-10`}>Entrar</Link></li>
                <li><Link to="/register" className={`${navLink} min-h-10`}>Cadastrar clínica</Link></li>
                <li><Link to="/tutor/login" className={`${navLink} min-h-10`}>Portal do Tutor</Link></li>
                <li>
                  <Link to={dashboardUrl} className={`${navLink} min-h-10`}>
                    Painel
                  </Link>
                </li>
              </ul>
            </nav>

            <nav className="md:col-span-3" aria-label="Portfólio">
              <h3 className="font-heading text-sm font-bold tracking-[-0.02em]">Portfólio</h3>
              <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                <li>
                  <a
                    href="https://github.com/moaaskt/vetos-ai"
                    target="_blank"
                    rel="noreferrer"
                    className={`${navLink} min-h-10 gap-1.5`}
                  >
                    Código no GitHub
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/moaaskt"
                    target="_blank"
                    rel="noreferrer"
                    className={`${navLink} min-h-10 gap-1.5`}
                  >
                    Autor (moaaskt)
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <a
                    href="https://vetos.moadev.com.br"
                    target="_blank"
                    rel="noreferrer"
                    className={`${navLink} min-h-10 gap-1.5`}
                  >
                    Demonstração ao vivo
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </a>
                </li>
                <li className="flex min-h-10 items-center px-1">Licença MIT</li>
              </ul>
            </nav>
          </div>

          <p className="mt-10 border-t border-border pt-6 text-xs text-muted-foreground">
            Construído com React, NestJS e PostgreSQL.
          </p>
        </div>
      </footer>
    </div>
  )
}
