import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  CalendarDays,
  LayoutDashboard,
  LogOut,
  PawPrint,
  Users,
  ChevronLeft,
  ChevronRight,
  Menu,
  Bell,
  Building2,
  X,
  AlertTriangle,
  Settings,
  BarChart3,
  Syringe,
  type LucideIcon,
} from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Button } from './ui/button'
import { MustChangePasswordGate } from './MustChangePasswordGate'
import { settingsApi } from '../api/settings'
import { cacheDisplayPreferences, type DateFormatPreference } from '../lib/datePreferences'

type NavItem = {
  to: string
  label: string
  icon: LucideIcon
}

const navItems: NavItem[] = [
  { to: '/dashboard', label: 'Painel', icon: LayoutDashboard },
  { to: '/clients', label: 'Clientes', icon: Users },
  { to: '/pets', label: 'Pacientes', icon: PawPrint },
  { to: '/appointments', label: 'Consultas', icon: CalendarDays },
  { to: '/vaccines', label: 'Vacinas', icon: Syringe },
  { to: '/analytics', label: 'Relatórios', icon: BarChart3 },
  { to: '/settings', label: 'Configurações', icon: Settings },
]

const superAdminNavItems: NavItem[] = [
  { to: '/super-admin/dashboard', label: 'Métricas da Plataforma', icon: LayoutDashboard },
  { to: '/super-admin/clinics', label: 'Gerenciar Clínicas', icon: Users },
]

const easeOut = 'ease-[cubic-bezier(0.23,1,0.32,1)]'
const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60'

function navLinkClass(isActive: boolean, isCollapsed = false): string {
  return [
    `flex min-h-10 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-[background-color,color,transform] duration-150 ${easeOut} ${focusRing} active:scale-[0.97]`,
    isCollapsed ? 'justify-center px-0' : '',
    isActive
      ? 'solid-primary font-semibold'
      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
  ].join(' ')
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, clinic, logout, exitImpersonation, updateClinic } = useAuth()
  const [clinicLogoUrl, setClinicLogoUrl] = useState<string | null>(null)
  const clinicLogoUrlRef = useRef<string | null>(null)
  const location = useLocation()
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  const currentNavItems =
    user?.role === 'SUPERADMIN' && !user?.isImpersonating ? superAdminNavItems : navItems

  // Uma vez por sessão (e ao trocar de clínica no suporte): popula o cache
  // de fuso/formato de data e reflete nome/logo do Perfil da Clínica na
  // sidebar/header. Falha aqui não bloqueia nada: usa o que já está salvo.
  const isClinicUser = Boolean(user) && !(user?.role === 'SUPERADMIN' && !user?.isImpersonating)
  const loadClinicIdentity = useCallback(async () => {
    const [preferencesResult, profileResult] = await Promise.allSettled([
      settingsApi.getPreferences(),
      settingsApi.getProfile(),
    ])
    if (preferencesResult.status === 'fulfilled') {
      const preferences = preferencesResult.value
      cacheDisplayPreferences({
        timezone: preferences.timezone ?? undefined,
        dateFormat: (preferences.dateFormat as DateFormatPreference) ?? undefined,
      })
    }
    if (profileResult.status === 'fulfilled') {
      const profile = profileResult.value
      if (profile.name) updateClinic({ name: profile.name })
      const shouldFetchLogo =
        profile.hasLogo === true ||
        Boolean(profile.logoKey) ||
        (profile.hasLogo === undefined && profile.logoKey === undefined)
      if (shouldFetchLogo) {
        try {
          const objectUrl = await settingsApi.fetchLogoObjectUrl()
          if (clinicLogoUrlRef.current) URL.revokeObjectURL(clinicLogoUrlRef.current)
          clinicLogoUrlRef.current = objectUrl
          setClinicLogoUrl(objectUrl)
          return
        } catch {
          // Sem logo acessível: mantém o ícone padrão.
        }
      }
    }
    if (clinicLogoUrlRef.current) URL.revokeObjectURL(clinicLogoUrlRef.current)
    clinicLogoUrlRef.current = null
    setClinicLogoUrl(null)
  }, [updateClinic])

  useEffect(() => {
    if (!isClinicUser) return
    void (async () => {
      await loadClinicIdentity()
    })()
    // Perfil salvo na tela de Configurações reflete aqui sem recarregar.
    const onProfileChanged = () => loadClinicIdentity()
    window.addEventListener('vetos:clinic-profile-changed', onProfileChanged)
    return () => window.removeEventListener('vetos:clinic-profile-changed', onProfileChanged)
  }, [isClinicUser, user?.clinicId, user?.isImpersonating, loadClinicIdentity])

  useEffect(() => {
    return () => {
      if (clinicLogoUrlRef.current) URL.revokeObjectURL(clinicLogoUrlRef.current)
    }
  }, [])

  const getBreadcrumb = () => {
    const path = location.pathname
    if (path.includes('super-admin/dashboard')) return 'Visão Geral da Plataforma'
    if (path.includes('super-admin/clinics')) return 'Gestão de Clínicas'
    if (path.includes('dashboard')) return 'Painel Central'
    if (path.includes('clients')) return 'Diretório de Tutores'
    if (path.includes('pets')) return 'Fichas de Pacientes'
    if (path.includes('appointments')) return 'Agenda de Consultas'
    if (path.includes('vaccines')) return 'Gestão de Imunização e Vacinas'
    if (path.includes('analytics')) return 'Relatórios Operacionais'
    if (path.includes('settings/messaging/smtp')) return 'Configurações / Mensageria / SMTP'
    if (path.includes('settings/messaging/whatsapp')) return 'Configurações / Mensageria / WhatsApp'
    if (path.includes('settings/messaging/templates')) return 'Configurações / Mensageria / Modelos'
    if (path.includes('settings/messaging/logs')) return 'Configurações / Mensageria / Histórico'
    if (path.includes('settings/messaging/reengagement'))
      return 'Configurações / Mensageria / Reengajamento IA'
    if (path.includes('settings/messaging')) return 'Configurações / Mensageria'
    if (path.includes('settings/profile')) return 'Configurações / Perfil da Clínica'
    if (path.includes('settings/team')) return 'Configurações / Equipe e Permissões'
    if (path.includes('settings/preferences')) return 'Configurações / Preferências Gerais'
    if (path.includes('settings')) return 'Configurações'
    if (path.includes('billing')) return 'Faturamento & Assinatura'
    return 'Ambiente de Trabalho'
  }

  const roleLabel =
    user?.role === 'SUPERADMIN'
      ? 'Administrador'
      : user?.role === 'STAFF'
        ? 'Equipe'
        : 'Gestor'
  const userInitial = (user?.name ?? user?.email)?.charAt(0).toUpperCase() ?? 'U'
  const userDisplayName = user?.name ?? user?.email ?? 'Usuário'
  const userSubtitle = user?.name && user?.email ? `${roleLabel} · ${user.email}` : roleLabel

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground selection:bg-teal-800 selection:text-white">
      <MustChangePasswordGate />
      {user?.isImpersonating && (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 border-b border-amber-600 badge-warning px-4 py-2 text-center text-sm font-medium">
          <AlertTriangle
            className="h-4 w-4 shrink-0 text-amber-950"
            aria-hidden="true"
          />
          <span>
            Sessão de suporte ativa: acessando a unidade{' '}
            <strong className="font-semibold">{user.clinicId}</strong>
          </span>
          <button
            type="button"
            onClick={exitImpersonation}
            className={`inline-flex min-h-9 items-center rounded-md bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white transition-[background-color,transform] duration-150 ${easeOut} hover:bg-amber-800 ${focusRing} active:scale-[0.97]`}
          >
            Encerrar sessão
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-row">
        <aside
          className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-border bg-card transition-[width] duration-200 ${easeOut} lg:flex ${
            isCollapsed ? 'w-20' : 'w-64'
          } ${user?.isImpersonating ? 'top-[53px]' : 'top-0'}`}
        >
          <div className="flex h-16 items-center justify-between gap-2 border-b border-border px-4">
            <div
              className={`flex min-w-0 items-center gap-3 ${isCollapsed ? 'w-full justify-center' : ''}`}
            >
              <ClinicBrandMark logoUrl={clinicLogoUrl} clinicName={clinic?.name} />
              {!isCollapsed && (
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-semibold tracking-tight text-foreground">
                    VetOS AI
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {clinic?.name ??
                      (user?.role === 'SUPERADMIN' ? 'Administração Geral' : 'Clínica')}
                  </span>
                </div>
              )}
            </div>
            {!isCollapsed && (
              <button
                type="button"
                onClick={() => setIsCollapsed(true)}
                aria-label="Recolher menu"
                title="Recolher menu"
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-[background-color,color,transform] duration-150 ${easeOut} hover:bg-muted hover:text-foreground ${focusRing} active:scale-[0.97]`}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {isCollapsed && (
            <div className="flex justify-center border-b border-border py-2">
              <button
                type="button"
                onClick={() => setIsCollapsed(false)}
                aria-label="Expandir menu"
                title="Expandir menu"
                className={`flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-[background-color,color,transform] duration-150 ${easeOut} hover:bg-muted hover:text-foreground ${focusRing} active:scale-[0.97]`}
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          <nav aria-label="Navegação principal" className="flex-1 space-y-1 overflow-y-auto p-3">
            {currentNavItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                title={isCollapsed ? item.label : undefined}
                aria-label={isCollapsed ? item.label : undefined}
                className={({ isActive }) => navLinkClass(isActive, isCollapsed)}
              >
                <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            ))}
          </nav>

          <div className="border-t border-border p-3">
            <div
              className={`flex items-center gap-3 px-2 py-1.5 ${isCollapsed ? 'justify-center px-0' : ''}`}
            >
              <div
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg icon-primary text-xs font-semibold"
              >
                {userInitial}
              </div>
              {!isCollapsed && (
                <div className="flex min-w-0 flex-1 flex-col text-xs">
                  <span className="truncate font-medium text-foreground">
                    {userDisplayName}
                  </span>
                  <span className="truncate text-muted-foreground">{userSubtitle}</span>
                </div>
              )}
            </div>
            {isCollapsed ? (
              <button
                type="button"
                onClick={logout}
                aria-label="Sair da conta"
                title="Sair da conta"
                className={`mt-1 flex h-10 w-full items-center justify-center rounded-lg text-muted-foreground transition-[background-color,color,transform] duration-150 ${easeOut} hover:bg-accent hover:text-destructive ${focusRing} active:scale-[0.97]`}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <Button
                variant="ghost"
                onClick={logout}
                className="mt-1 h-10 w-full justify-start gap-2.5 rounded-lg px-2.5 text-xs text-muted-foreground hover:bg-accent hover:text-destructive"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sair da conta</span>
              </Button>
            )}
          </div>
        </aside>

        {isMobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              className="fixed inset-0 bg-slate-950/60"
              onClick={() => setIsMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="animate-in slide-in-from-left fixed inset-y-0 left-0 flex w-72 flex-col justify-between border-r border-border bg-card p-5 shadow-xl duration-200">
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-border pb-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <ClinicBrandMark logoUrl={clinicLogoUrl} clinicName={clinic?.name} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold tracking-tight text-foreground">
                        VetOS AI
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {clinic?.name ?? 'Clínica Operacional'}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsMobileMenuOpen(false)}
                    aria-label="Fechar menu"
                    className="h-10 w-10 shrink-0 rounded-lg"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </Button>
                </div>
                <nav aria-label="Navegação principal" className="space-y-1">
                  {currentNavItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={({ isActive }) => navLinkClass(isActive)}
                    >
                      <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  ))}
                </nav>
              </div>
              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex items-center gap-3 rounded-lg bg-muted/50 p-3">
                  <div
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg icon-primary font-semibold"
                  >
                    {userInitial}
                  </div>
                  <div className="min-w-0 overflow-hidden text-xs">
                    <p className="truncate font-medium text-foreground">{userDisplayName}</p>
                    <p className="truncate text-muted-foreground">{userSubtitle}</p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsMobileMenuOpen(false)
                    logout()
                  }}
                  className="h-10 w-full gap-2 border-destructive/40 text-destructive hover:bg-accent hover:text-destructive"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sair da conta
                </Button>
              </div>
            </div>
          </div>
        )}

        <div
          className={`flex min-w-0 flex-1 flex-col transition-[padding] duration-200 ${easeOut} ${
            isCollapsed ? 'lg:pl-20' : 'lg:pl-64'
          }`}
        >
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-background px-4 md:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsMobileMenuOpen(true)}
                aria-label="Abrir menu"
                className="h-10 w-10 shrink-0 rounded-lg text-muted-foreground hover:text-foreground lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </Button>
              <nav aria-label="Trilha de navegação" className="flex min-w-0 items-center gap-2 text-sm">
                <span className="hidden font-medium text-muted-foreground sm:inline">VetOS</span>
                <span className="hidden text-muted-foreground sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="truncate font-semibold tracking-tight text-foreground">
                  {getBreadcrumb()}
                </span>
              </nav>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <div className="mr-1 hidden items-center gap-2 text-sm text-muted-foreground md:flex">
                {user?.role === 'SUPERADMIN' ? (
                  <>
                    <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="font-medium text-foreground">Plataforma Global</span>
                  </>
                ) : (
                  <>
                    {clinicLogoUrl ? (
                      <img
                        src={clinicLogoUrl}
                        alt=""
                        className="h-6 w-6 shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <PawPrint className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span className="max-w-48 truncate font-medium text-foreground">
                      {clinic?.name ?? 'Clínica Operacional'}
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                aria-label="Notificações"
                title="Notificações"
                className={`flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-[border-color,background-color,color,transform] duration-150 ${easeOut} hover:border-primary/40 hover:bg-muted hover:text-foreground ${focusRing} active:scale-[0.97]`}
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
              </button>


              <div
                aria-hidden="true"
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-xs font-semibold text-primary-foreground lg:hidden"
              >
                {userInitial}
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6 md:p-8">{children}</main>
        </div>
      </div>
    </div>
  )
}


/** Logo da clínica na sidebar; sem logo, o ícone padrão do VetOS. */
function ClinicBrandMark({
  logoUrl,
  clinicName,
}: {
  logoUrl: string | null
  clinicName?: string
}) {
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={clinicName ? `Logo de ${clinicName}` : 'Logo da clínica'}
        className="h-10 w-10 shrink-0 rounded-lg object-cover"
      />
    )
  }
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary font-bold text-primary-foreground">
      <PawPrint className="h-5 w-5" aria-hidden="true" />
    </div>
  )
}
