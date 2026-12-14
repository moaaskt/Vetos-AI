import { useMemo } from 'react'

interface NotificationTrendChartProps {
  data: { date: string; sent: number; failed: number }[]
}

export function NotificationTrendChart({ data }: NotificationTrendChartProps) {
  const maxTotal = useMemo(() => {
    const totals = data.map((d) => d.sent + d.failed)
    return Math.max(...totals, 1) // evitar divisão por zero
  }, [data])

  const formatDate = (dateStr: string) => {
    try {
      const [, month, day] = dateStr.split('-')
      return `${day}/${month}`
    } catch {
      return dateStr
    }
  }

  return (
    <div className="flex h-full flex-col justify-between space-y-4">
      <div className="flex items-center gap-4 text-xs font-medium text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
          Sucesso
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-destructive" aria-hidden="true" />
          Falhas
        </span>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="relative flex h-48 min-w-[340px] items-end justify-between gap-1 border-b border-border px-1 pt-6 sm:min-w-0">
          {data.map((item) => {
            const total = item.sent + item.failed
            const percentageTotal = (total / maxTotal) * 100

            const sentPercentage = total > 0 ? (item.sent / total) * 100 : 0
            const failedPercentage = total > 0 ? (item.failed / total) * 100 : 0

            return (
              <div
                key={item.date}
                className="group relative flex h-full min-w-[6px] flex-1 flex-col items-center justify-end sm:min-w-0"
                title={`${formatDate(item.date)}: Sucesso: ${item.sent}, Falhas: ${item.failed}`}
              >
                <div className="absolute bottom-full z-10 mb-2 hidden flex-col items-center group-hover:flex">
                  <div className="space-y-1 whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1.5 text-[11px] font-medium text-popover-foreground">
                    <div className="mb-1 border-b border-border pb-0.5 text-center font-semibold tabular-nums">
                      {formatDate(item.date)}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                      <span className="tabular-nums">Sucesso: {item.sent}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-destructive" aria-hidden="true" />
                      <span className="tabular-nums">Falhas: {item.failed}</span>
                    </div>
                  </div>
                  <div className="-mt-1 h-1.5 w-1.5 rotate-45 border-b border-r border-border bg-popover" />
                </div>

                <div
                  className="relative flex w-full flex-col justify-end overflow-hidden rounded-t-[3px] transition-[height] duration-150 ease-out-strong"
                  style={{ height: `${percentageTotal}%` }}
                >
                  {item.failed > 0 && (
                    <div
                      className="w-full bg-destructive/70 transition-colors duration-150 group-hover:bg-destructive"
                      style={{ height: `${failedPercentage}%` }}
                    />
                  )}
                  {item.sent > 0 && (
                    <div
                      className="w-full bg-primary/50 transition-colors duration-150 group-hover:bg-primary"
                      style={{ height: `${sentPercentage}%` }}
                    />
                  )}
                  {total === 0 && (
                    <div className="h-[2px] w-full bg-secondary group-hover:bg-muted-foreground/40" />
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="flex select-none justify-between px-1 text-[11px] font-medium text-muted-foreground tabular-nums">
        <span>Início ({data[0] ? formatDate(data[0].date) : ''})</span>
        <span>Meio ({data[15] ? formatDate(data[15].date) : ''})</span>
        <span>Fim ({data[data.length - 1] ? formatDate(data[data.length - 1].date) : ''})</span>
      </div>
    </div>
  )
}
