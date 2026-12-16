import { Link } from 'react-router-dom'
import {
  Mail,
  MessageSquare,
  FileText,
  History,
  ArrowLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react'

export function MessagingHubPage() {
  const hubItems = [
    {
      title: 'Reengajamento por IA (Retenção)',
      description: 'Identifique tutores inativos há mais de 90 dias e envie lembretes de retorno gerados por IA.',
      icon: Sparkles,
      href: '/settings/messaging/reengagement',
    },
    {
      title: 'Servidor de E-mail (SMTP)',
      description: 'Configure servidores SMTP reais para envios de e-mails administrativos.',
      icon: Mail,
      href: '/settings/messaging/smtp',
    },
    {
      title: 'WhatsApp (Meta Cloud API)',
      description: 'API Oficial da Meta: credenciais Graph API, verificação de webhook e status.',
      icon: MessageSquare,
      href: '/settings/messaging/whatsapp',
    },
    {
      title: 'Modelos de Mensagem (Templates)',
      description: 'Customize e-mails e mensagens de lembretes ou consultas.',
      icon: FileText,
      href: '/settings/messaging/templates',
    },
    {
      title: 'Histórico de Envios (Logs)',
      description: 'Monitore o status de cada notificação entregue e tente reenvios.',
      icon: History,
      href: '/settings/messaging/logs',
    },
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header Area */}
      <div className="border-b border-border pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
            <Link to="/settings" className="flex items-center gap-1 hover:text-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 rounded-sm">
              <ArrowLeft className="h-3 w-3" aria-hidden="true" />
              Configurações
            </Link>
            <span>/</span>
            <span className="text-foreground font-medium">Mensageria e Notificações</span>
          </div>
          <h1 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground">Mensageria e Notificações</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Gerencie servidores de e-mail, automatize templates e monitore o status de envio de notificações da clínica.
          </p>
        </div>
      </div>

      {/* Lista de canais e ferramentas */}
      <nav aria-label="Ferramentas de mensageria" className="overflow-hidden rounded-lg border border-border bg-card">
        <ul className="divide-y divide-border">
          {hubItems.map((item) => {
          const Icon = item.icon
          return (
            <li key={item.title}>
              <Link
                to={item.href}
                className="group flex min-h-16 items-center gap-4 px-5 py-4 transition-[background-color,transform] duration-150 ease-out-strong hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70 active:scale-[0.99]"
              >
                <Icon className="h-5 w-5 shrink-0 text-muted-foreground transition-colors duration-150 group-hover:text-primary" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-foreground transition-colors duration-150 group-hover:text-primary">
                    {item.title}
                  </span>
                  <span className="mt-0.5 block max-w-2xl text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-[color,transform] duration-150 ease-out-strong group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
              </Link>
            </li>
          )
          })}
        </ul>
      </nav>
    </div>
  )
}
