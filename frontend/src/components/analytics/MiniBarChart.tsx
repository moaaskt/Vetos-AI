import { useMemo } from 'react'

interface MiniBarChartProps {
  data: { date: string; count: number }[]
}

export function MiniBarChart({ data }: MiniBarChartProps) {
  const maxCount = useMemo(() => {
    const counts = data.map((d) => d.count)
    return Math.max(...counts, 1) // evitar divisão por zero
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
      <div className="overflow-x-auto pb-2">
        <div className="relative flex h-48 min-w-[340px] items-end justify-between gap-1 border-b border-border px-1 pt-6 sm:min-w-0">
          {data.map((item) => {
            const percentage = (item.count / maxCount) * 100

            return (
              <div
                key={item.date}
                className="group relative flex h-full min-w-[6px] flex-1 flex-col items-center justify-end sm:min-w-0"
                title={`${formatDate(item.date)}: ${item.count} ${item.count === 1 ? 'consulta' : 'consultas'}`}
              >
                <div className="absolute bottom-full z-10 mb-2 hidden flex-col items-center group-hover:flex">
                  <div className="whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1.5 text-[11px] font-medium text-popover-foreground">
                    <span className="text-muted-foreground">{formatDate(item.date)}:</span>{' '}
                    <span className="font-semibold text-primary tabular-nums">{item.count}</span>{' '}
                    {item.count === 1 ? 'consulta' : 'consultas'}
                  </div>
                  <div className="-mt-1 h-1.5 w-1.5 rotate-45 border-b border-r border-border bg-popover" />
                </div>

                <div
                  className={`w-full rounded-t-[3px] transition-[background-color,height] duration-150 ease-out-strong ${
                    item.count === 0
                      ? 'bg-secondary group-hover:bg-muted-foreground/40'
                      : 'bg-primary/30 group-hover:bg-primary'
                  }`}
                  style={{ height: item.count === 0 ? '2px' : `${percentage}%` }}
                />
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
