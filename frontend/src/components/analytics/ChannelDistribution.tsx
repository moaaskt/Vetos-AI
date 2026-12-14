import { Mail, MessageSquare } from 'lucide-react'

interface ChannelDistributionProps {
  data: {
    EMAIL: number
    WHATSAPP: number
  }
}

export function ChannelDistribution({ data }: ChannelDistributionProps) {
  const total = data.EMAIL + data.WHATSAPP

  const emailPercentage = total > 0 ? Math.round((data.EMAIL / total) * 100) : 0
  const whatsappPercentage = total > 0 ? Math.round((data.WHATSAPP / total) * 100) : 0

  const channels = [
    {
      label: 'E-mail',
      value: data.EMAIL,
      percentage: emailPercentage,
      icon: Mail,
      iconClass: 'bg-secondary text-muted-foreground',
      barClass: 'bg-muted-foreground/60',
      dotClass: 'bg-muted-foreground/60',
    },
    {
      label: 'WhatsApp',
      value: data.WHATSAPP,
      percentage: whatsappPercentage,
      icon: MessageSquare,
      iconClass: 'bg-primary/10 text-primary',
      barClass: 'bg-primary',
      dotClass: 'bg-primary',
    },
  ]

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 divide-x divide-border rounded-lg border border-border">
        {channels.map((channel) => (
          <div key={channel.label} className="flex items-center gap-3 p-4">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${channel.iconClass}`}
            >
              <channel.icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="block text-xs font-medium text-muted-foreground">
                {channel.label}
              </span>
              <span className="block text-xl font-semibold tracking-tight text-foreground tabular-nums">
                {channel.value.toLocaleString('pt-BR')}{' '}
                <span className="text-xs font-normal text-muted-foreground">envios</span>
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <div
          className="flex h-3 w-full overflow-hidden rounded-full bg-secondary"
          role="img"
          aria-label={
            total > 0
              ? `E-mail: ${emailPercentage}%, WhatsApp: ${whatsappPercentage}%`
              : 'Nenhuma notificação enviada no período'
          }
        >
          {channels.map(
            (channel) =>
              channel.value > 0 && (
                <div
                  key={channel.label}
                  className={`h-full transition-[width] duration-150 ease-out-strong ${channel.barClass}`}
                  style={{ width: `${channel.percentage}%` }}
                  title={`${channel.label}: ${channel.percentage}%`}
                />
              )
          )}
          {total === 0 && (
            <div className="flex h-full w-full items-center justify-center text-[11px] font-medium text-muted-foreground">
              Nenhuma notificação enviada no período
            </div>
          )}
        </div>

        {total > 0 && (
          <div className="flex justify-between text-xs font-medium text-muted-foreground tabular-nums">
            {channels.map((channel) => (
              <span key={channel.label} className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${channel.dotClass}`} aria-hidden="true" />
                {channel.percentage}% {channel.label}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
