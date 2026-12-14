interface TimelineGroupHeaderProps {
  /** Formatted month/year string, e.g. "Julho de 2026" */
  label: string;
}

export function TimelineGroupHeader({ label }: TimelineGroupHeaderProps) {
  return (
    <div className="flex items-center gap-3 pt-2 pb-1" role="separator">
      <div className="h-px flex-1 bg-border" />
      <h3 className="select-none whitespace-nowrap text-xs font-medium text-muted-foreground">
        {label}
      </h3>
      <div className="h-px flex-1 bg-border" />
    </div>
  );
}
