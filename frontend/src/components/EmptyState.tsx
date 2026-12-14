import * as React from "react"
import type { LucideIcon } from "lucide-react"
import { Button } from "./ui/button"

interface EmptyStateProps {
  title: string
  description: string
  icon: LucideIcon | React.ReactNode
  actionLabel?: string
  onAction?: () => void
}

export function EmptyState({
  title,
  description,
  icon: Icon,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card p-8 text-center animate-in fade-in-0 duration-200">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        {React.isValidElement(Icon) ? (
          Icon
        ) : (
          // @ts-expect-error - Assuming it's a component like LucideIcon
          <Icon className="h-6 w-6" />
        )}
      </div>
      <h3 className="mb-1.5 font-heading text-lg font-semibold tracking-[-0.02em] text-foreground">{title}</h3>
      <p className="mb-6 max-w-sm text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
      {actionLabel && onAction && (
        <Button onClick={onAction} variant="default">
          {actionLabel}
        </Button>
      )}
    </div>
  )
}
