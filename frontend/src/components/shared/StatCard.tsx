import { type LucideIcon, TrendingUp, TrendingDown } from 'lucide-react'
import { cn } from '@/lib/utils'

interface StatCardProps {
  icon: LucideIcon
  label: string
  value: string | number
  trend?: { value: number; label?: string }
  className?: string
}

export function StatCard({ icon: Icon, label, value, trend, className }: StatCardProps) {
  const isPositive = trend ? trend.value >= 0 : undefined

  return (
    <div className={cn(
      'stat-card rounded-xl border border-border bg-card p-5 transition-colors hover:bg-card/80',
      className,
    )}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-4.5 w-4.5 text-primary" />
        </div>
        {trend && (
          <div className={cn(
            'flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium',
            isPositive ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive',
          )}>
            {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {Math.abs(trend.value)}%
          </div>
        )}
      </div>
      <p className="text-2xl font-semibold text-foreground tracking-tight">{value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
      {trend?.label && (
        <p className="mt-1 text-[11px] text-text-tertiary">{trend.label}</p>
      )}
    </div>
  )
}
