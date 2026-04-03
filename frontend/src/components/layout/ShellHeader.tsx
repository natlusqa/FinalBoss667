import { useState, useRef, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Bell, Inbox, Menu, Search, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/stores/authStore'
import { useOrgStore } from '@/stores/orgStore'
import { useContextStore } from '@/stores/contextStore'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { cn } from '@/lib/utils'
import { ROLE_LABELS } from '@/types'
import type { ShellType } from '@/types'
import { AvatarImage } from '@/components/shared/AvatarImage'

const SHELL_META: Record<ShellType, { labelKey: string; color: string; bgColor: string }> = {
  platform: { labelKey: 'shell.platform', color: 'text-shell-platform', bgColor: 'bg-shell-platform/10' },
  company: { labelKey: 'shell.company', color: 'text-shell-company', bgColor: 'bg-shell-company/10' },
  department: { labelKey: 'shell.department', color: 'text-shell-project', bgColor: 'bg-shell-project/10' },
}

interface ShellHeaderProps {
  onMobileMenuToggle?: () => void
}

export function ShellHeader({ onMobileMenuToggle }: ShellHeaderProps) {
  const { t } = useTranslation()
  const fullName = useAuthStore((s) => s.fullName)
  const avatarUrl = useAuthStore((s) => s.avatarUrl)
  const { activeOrg } = useOrgStore()
  const { shell } = useContextStore()
  const location = useLocation()
  const navigate = useNavigate()

  const current = activeOrg()
  const currentShell = shell ?? 'company'
  const shellMeta = SHELL_META[currentShell] ?? SHELL_META.company
  const role = current?.role ?? null

  // Build breadcrumb
  const pathParts = location.pathname.split('/').filter(Boolean)
  const shellLabel = t(shellMeta.labelKey)
  const contextName = current?.orgName || shellLabel
  const segmentLabels: Record<string, string> = {
    dashboard: t('nav.dashboard'),
    company: t('shell.company'),
    people: t('nav.employees'),
    teams: t('nav.teams'),
    projects: t('nav.departments'),
    approvals: t('nav.approvals'),
    documents: t('nav.documents'),
    analytics: t('nav.reports'),
    settings: t('nav.settings'),
    platform: t('shell.platform'),
    companies: t('nav.companies'),
    users: t('nav.platformUsers'),
    department: t('shell.department'),
    board: t('nav.board'),
    tasks: t('nav.tasks'),
    members: t('nav.members'),
    support: t('nav.support'),
    profile: t('nav.profile'),
    search: t('nav.search', 'Поиск'),
    explore: t('search.eyebrow', 'Explore'),
  }

  let breadcrumb = contextName
  let title = ''

  if (location.pathname.startsWith('/explore/companies/')) {
    breadcrumb = t('search.title', 'Поиск')
    title = t('search.openCompany', 'Открыть компанию')
  } else if (location.pathname.startsWith('/explore/users/')) {
    breadcrumb = t('search.title', 'Поиск')
    title = t('search.openProfile', 'Открыть профиль')
  } else if (pathParts.length > 1) {
    const rawPageName = pathParts[pathParts.length - 1]
    const pageName = segmentLabels[rawPageName] ?? rawPageName.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    breadcrumb = `${contextName} / ${pageName}`
    title = pageName
  } else if (location.pathname === '/search') {
    breadcrumb = t('search.title', 'Поиск')
    title = t('search.title', 'Поиск')
  } else {
    title = t(`shell.${currentShell}`)
  }

  const [showNotifications, setShowNotifications] = useState(false)
  const bellRef = useRef<HTMLButtonElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current && !dropdownRef.current.contains(e.target as Node) &&
        bellRef.current && !bellRef.current.contains(e.target as Node)
      ) {
        setShowNotifications(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const initials = fullName
    ? fullName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : 'U'

  return (
    <header
      className={cn(
        'shell-header-surface sticky top-0 z-30 flex h-16 items-center justify-between border-b px-4 md:px-6',
        'border-border',
      )}
      role="banner"
    >
      {/* Left: mobile menu + shell indicator + breadcrumb */}
      <div className="min-w-0 flex items-center gap-2 md:gap-3">
        {/* Mobile hamburger */}
        {onMobileMenuToggle && (
          <button
            onClick={onMobileMenuToggle}
            className="md:hidden flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label={t('a11y.openMenu')}
          >
            <Menu className="h-5 w-5" />
          </button>
        )}

        <div className={cn('hidden sm:flex h-7 items-center gap-1.5 rounded-full px-2.5 soft-inset-ring', shellMeta.bgColor)}>
          <div className={cn('h-1.5 w-1.5 rounded-full', shellMeta.color.replace('text-', 'bg-'))} />
          <span className={cn('text-[10px] font-semibold uppercase tracking-wider', shellMeta.color)}>
            {shellLabel}
          </span>
        </div>

        <div className="min-w-0">
          <p className="hidden truncate text-[11px] text-muted-foreground sm:block">{breadcrumb}</p>
          <h1 className="truncate text-[16px] font-semibold tracking-tight text-foreground">{title}</h1>
        </div>

        {role && (
          <div className="hidden lg:flex items-center gap-1.5 rounded-full border border-border/80 bg-background/80 px-2.5 py-1 soft-inset-ring">
            <Sparkles className="h-3 w-3 text-primary" />
            <span className="text-[11px] font-medium text-muted-foreground">
              {ROLE_LABELS[role]}
            </span>
          </div>
        )}
      </div>

      {/* Right: actions */}
      <div className="flex items-center gap-2 md:gap-2.5">
        <button
          onClick={() => navigate('/search')}
          className="hidden items-center gap-2 rounded-full border border-border/80 bg-background/80 px-3 py-2 text-[13px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground md:flex soft-inset-ring"
          aria-label={t('nav.search', 'Поиск')}
        >
          <Search className="h-3.5 w-3.5" />
          <span>{t('nav.search', 'Поиск')}</span>
          <span className="rounded-md border border-border bg-card px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            Ctrl+K
          </span>
        </button>

        <div className="hidden md:block">
          <LanguageSwitcher />
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            ref={bellRef}
            onClick={() => setShowNotifications((v) => !v)}
            className="relative flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            title={t('header.notificationsTooltip')}
            aria-label={t('header.notificationsTooltip', 'Notifications')}
            aria-expanded={showNotifications}
          >
            <Bell className="h-4 w-4" />
          </button>

          {showNotifications && (
            <div
            ref={dropdownRef}
            className="notification-dropdown shell-panel absolute right-0 top-full z-50 mt-2 w-80 rounded-2xl p-2"
            role="dialog"
            aria-label={t('a11y.notifications')}
          >
            <div className="flex items-center justify-between px-3 pt-2 pb-1">
                <span className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                  {t('header.notifications')}
                </span>
                <span className="rounded-full border border-border bg-background px-2 py-1 text-[10px] font-medium text-muted-foreground">0</span>
              </div>
              <div className="h-px bg-border mx-2 my-1" />
              <div className="flex flex-col items-center gap-2 px-3 py-10">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/8">
                  <Inbox className="h-7 w-7 text-primary/70" />
                </div>
                <p className="text-sm font-medium text-foreground">{t('header.noNotifications')}</p>
                <p className="max-w-[220px] text-center text-xs leading-5 text-muted-foreground">
                  Все важные события по HR, recruitment и организации будут появляться здесь.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* User */}
        <button
          onClick={() => navigate('/profile')}
          className="soft-inset-ring flex items-center gap-2 rounded-full border border-border/80 bg-background/80 px-2 py-1.5 transition-colors hover:bg-accent"
          aria-label={t('a11y.profile')}
        >
          {avatarUrl ? (
            <AvatarImage src={avatarUrl} name={fullName} className="h-7 w-7 rounded-full object-cover" />
          ) : (
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
              {initials}
            </div>
          )}
          <span className="hidden max-w-24 truncate text-[13px] font-medium text-foreground sm:inline">
            {fullName ?? t('common.user')}
          </span>
        </button>
      </div>
    </header>
  )
}
