import { cn } from '@/lib/utils'

export function UiCard({ className, ...props }) {
  return <div className={cn('rounded-lg border border-border bg-card text-card-foreground p-5 shadow-sm', className)} {...props} />
}

export function UiCardTitle({ className, ...props }) {
  return <h3 className={cn('font-display text-[15px] font-bold text-blanco mb-3', className)} {...props} />
}
