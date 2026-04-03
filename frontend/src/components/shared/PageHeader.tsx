import { type ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'

interface BreadcrumbItem {
  label: string
  to?: string
}

interface PageHeaderProps {
  title: string
  description?: string
  actions?: ReactNode
  eyebrow?: string
  badge?: ReactNode
  breadcrumbs?: BreadcrumbItem[]
  backLink?: { to: string; label?: string }
  tabs?: ReactNode
  className?: string
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  badge,
  breadcrumbs,
  backLink,
  tabs,
  className,
}: PageHeaderProps) {
  return (
    <div className={cn('mb-6 space-y-4', className)}>
      {(breadcrumbs?.length || backLink || eyebrow) && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {backLink && (
            <Link
              to={backLink.to}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors hover:bg-accent hover:text-foreground"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              {backLink.label ?? 'Back'}
            </Link>
          )}
          {eyebrow && <span className="font-medium uppercase tracking-[0.14em] text-text-tertiary">{eyebrow}</span>}
          {breadcrumbs?.map((item, index) => (
            <span key={`${item.label}-${index}`} className="inline-flex items-center gap-2">
              {index > 0 && <span className="text-border">/</span>}
              {item.to ? (
                <Link to={item.to} className="transition-colors hover:text-foreground">
                  {item.label}
                </Link>
              ) : (
                <span className="text-foreground">{item.label}</span>
              )}
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
            {badge}
          </div>
          {description && (
            <p className="max-w-3xl text-sm leading-6 text-muted-foreground">{description}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>

      {tabs && (
        <div className="border-b border-border pb-0">
          {tabs}
        </div>
      )}
    </div>
  )
}
