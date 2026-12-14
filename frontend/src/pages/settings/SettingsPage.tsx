import { Link } from 'react-router-dom'
import {
  Bell,
  Building2,
  Users,
  Sliders,
  ArrowRight,
  Syringe,
  CreditCard,
} from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'

export function SettingsPage() {
  const cards = [
    {
      to: '/billing',
      title: 'Faturamento & Assinatura',
      description: 'Acompanhe o consumo das cotas da clínica (equipe, disparos de mensagens e espaço em disco), veja os benefícios do plano e faça upgrades.',
      icon: CreditCard,
      active: true,
      badge: 'Ativo',
      badgeClass: 'bg-primary/10 text-primary border-primary/20',
    },
    {
      to: '/settings/messaging',
      title: 'Mensageria e Notificações',
      description: 'Configure servidores de e-mail SMTP, simule WhatsApp, gerencie modelos de mensagens e acompanhe o histórico de envios com auditoria em tempo real.',
      icon: Bell,
      active: true,
      badge: 'Ativo',
      badgeClass: 'bg-primary/10 text-primary border-primary/20',
    },
    {
      to: '/settings/vaccines',
      title: 'Protocolos Vacinais',
      description: 'Configure protocolos de vacinação padrão por espécie (Ex: cães e gatos) com intervalos de doses automáticos e sequenciais.',
      icon: Syringe,
      active: true,
      badge: 'Novo',
      badgeClass: 'bg-primary/10 text-primary border-primary/20',
    },
    {
      to: '#',
      title: 'Perfil da Clínica',
      description: 'Edite as informações gerais da clínica, detalhes de contato, endereços, logo e horários de funcionamento operacional.',
      icon: Building2,
      active: false,
      badge: 'Em Breve',
      badgeClass: 'bg-muted text-muted-foreground border-border',
    },
    {
      to: '#',
      title: 'Equipe e Permissões',
      description: 'Gerencie os usuários do sistema, convide veterinários e secretários, e ajuste os níveis de acesso (RBAC) de cada membro.',
      icon: Users,
      active: false,
      badge: 'Em Breve',
      badgeClass: 'bg-muted text-muted-foreground border-border',
    },
    {
      to: '#',
      title: 'Preferências Gerais',
      description: 'Ajuste preferências de sistema, fusos horários locais, formatos de data e comportamento padrão de lembretes da agenda.',
      icon: Sliders,
      active: false,
      badge: 'Em Breve',
      badgeClass: 'bg-muted text-muted-foreground border-border',
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Configurações da Clínica"
        description="Gerencie e personalize o funcionamento geral da clínica, controle acessos e integre serviços externos de comunicação."
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {cards.map((card) => {
          const Icon = card.icon
          const content = (
            <div className="flex h-full flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                      card.active
                        ? 'bg-primary/10 text-primary'
                        : 'bg-secondary text-muted-foreground'
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${card.badgeClass}`}
                  >
                    {card.badge}
                  </span>
                </div>
                <div className="space-y-1.5">
                  <h2
                    className={`text-base font-semibold tracking-tight text-foreground ${
                      card.active
                        ? 'transition-colors duration-150 group-hover:text-primary'
                        : ''
                    }`}
                  >
                    {card.title}
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {card.description}
                  </p>
                </div>
              </div>

              {card.active && (
                <div className="flex items-center gap-1.5 pt-5 text-sm font-medium text-primary">
                  <span>Acessar configurações</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 ease-out-strong group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              )}
            </div>
          )

          if (card.active) {
            return (
              <Link
                key={card.title}
                to={card.to}
                className="group block h-full rounded-lg border border-border bg-card p-5 transition-[border-color,background-color,transform] duration-150 ease-out-strong hover:border-primary/40 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97]"
              >
                {content}
              </Link>
            )
          }

          return (
            <div
              key={card.title}
              aria-disabled="true"
              className="h-full rounded-lg border border-border bg-muted/30 p-5"
            >
              {content}
            </div>
          )
        })}
      </div>
    </div>
  )
}
