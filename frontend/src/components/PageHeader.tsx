import React from 'react'

type PageHeaderProps = {
  title: string
  description: string
  badge?: string
  action?: React.ReactNode
}

export function PageHeader({ title, description, badge, action }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-border pb-5 md:flex-row md:items-center md:justify-between">
      <div className="space-y-1">
        {badge && (
          <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
            {badge}
          </span>
        )}
        <h1 className="font-heading text-2xl font-semibold tracking-[-0.02em] text-foreground">{title}</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {action}
      </div>
    </div>
  )
}
