import { useState, useRef, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Bell, Inbox, Menu, Search, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/stores/authStore'
import { useOrgStore } from '@/stores/orgStore'
import { useContextStore } from '@/stores/contextStore'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { cn } from '@/lib/utils'
import { ROLE_LABELS } from '@/types'
import type { ShellType } from '@/types'
import { AvatarImage } from '@/components/shared/AvatarImage'

/* ── Shell meta for indicator ── */
const SHELL_META: Record<ShellType, { labelKey: string; accent: string; bg: string; dot: string }> = {
  platform: {
    labelKey: 'shell.platform',
    accent: 'text-shell-platform',
    bg: 'bg-shell-platform/10',
    dot: 'bg-shell-platform',
  },
  company: {
    labelKey: 'shell.company',
    accent: 'text-shell-company',
    bg: 'bg-shell-company/10',
    dot: 'bg-shell-company',
  },
  department: {
    labelKey: 'shell.department',
    accent: 'text-shell-department',
    bg: 'bg-shell-department/10',
    dot: 'bg-shell-department',
  },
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
  const meta = SHELL_META[currentShell] ?? SHELL_META.company
  const role = current?.role ?? null

  /* ── Breadcrumb logic ── */
  const pathParts = location.pathname.split('/').filter(Boolean)
  const shellLabel = t(meta.labelKey)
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
    search: t('nav.search', 'Search'),
    explore: t('search.eyebrow', 'Explore'),
  }

  let breadcrumbSegments: string[] = [contextName]
  let title = ''

  if (location.pathname.startsWith('/explore/companies/')) {
    breadcrumbSegments = [t('search.title', 'Search')]
    title = t('search.openCompany', 'Company')
  } else if (location.pathname.startsWith('/explore/users/')) {
    breadcrumbSegments = [t('search.title', 'Search')]
    title = t('search.openProfile', 'Profile')
  } else if (location.pathname === '/search') {
    breadcrumbSegments = []
    title = t('search.title', 'Search')
  } else if (pathParts.length > 1) {
    const rawPageName = pathParts[pathParts.length - 1]
    const pageName = segmentLabels[rawPageName] ??
      rawPageName.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    breadcrumbSegments = [contextName]
    title = pageName
  } else {
    title = t(`shell.${currentShell}`)
  }

  /* ── Notification dropdown ── */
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
      className="shell-header-surface sticky top-0 z-30 flex h-[var(--header-height)] items-center justify-between px-4 md:px-6"
      role="banner"
    >
      {/* ═══ Left side ═══ */}
      <div className="min-w-0 flex items-center gap-3">
        {/* Mobile menu toggle */}
        {onMobileMenuToggle && (
          <button
            onClick={onMobileMenuToggle}
            className="md:hidden flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
            aria-label={t('a11y.openMenu')}
          >
            <Menu className="h-5 w-5" />
          </button>
        )}

        {/* Shell indicator pill */}
        <div className={cn('hidden sm:flex h-6 items-center gap-1.5 rounded-md px-2', meta.bg)}>
          <div className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} />
          <span className={cn('text-[10px] font-semibold uppercase tracking-wider', meta.accent)}>
            {shellLabel}
          </span>
        </div>

        {/* Breadcrumb + Title */}
        <div className="min-w-0">
          {breadcrumbSegments.length > 0 && (
            <div className="hidden sm:flex items-center gap-1 text-[11px] text-text-tertiary">
              {breadcrumbSegments.map((seg, i) => (
                <span key={i} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight className="h-2.5 w-2.5" />}
                  <span className="truncate max-w-[160px]">{seg}</span>
                </span>
              ))}
              {title && (
                <>
                  <ChevronRight className="h-2.5 w-2.5" />
                  <span className="truncate max-w-[200px] text-text-secondary font-medium">{title}</span>
                </>
              )}
            </div>
          )}
          <h1 className="truncate text-[15px] font-semibold tracking-tight text-foreground sm:hidden">
            {title}
          </h1>
        </div>

        {/* Role badge */}
        {role && (
          <span className="hidden lg:inline-flex items-center rounded-md bg-surface-2 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-text-secondary">
            {ROLE_LABELS[role]}
          </span>
        )}
      </div>

      {/* ═══ Right side ═══ */}
      <div className="flex items-center gap-1 md:gap-1.5">
        {/* Search button (desktop) */}
        <button
          onClick={() => navigate('/search')}
          className="hidden md:flex items-center gap-2 rounded-lg border border-border bg-surface-hover/50 px-3 py-1.5 text-[13px] text-text-secondary transition-colors hover:bg-surface-hover hover:text-foreground hover:border-border-hover"
          aria-label={t('nav.search', 'Search')}
        >
          <Search className="h-3.5 w-3.5" />
          <span>{t('nav.search', 'Search')}</span>
          <kbd className="ml-2 rounded border border-border bg-surface-1 px-1.5 py-0.5 text-[10px] font-medium text-text-tertiary">
            Ctrl+K
          </kbd>
        </button>

        {/* Language switcher */}
        <div className="hidden md:block">
          <LanguageSwitcher />
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            ref={bellRef}
            onClick={() => setShowNotifications((v) => !v)}
            className="relative flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-hover hover:text-foreground"
            title={t('header.notificationsTooltip')}
            aria-label={t('header.notificationsTooltip', 'Notifications')}
            aria-expanded={showNotifications}
          >
            <Bell className="h-[18px] w-[18px]" />
          </button>

          {showNotifications && (
            <div
              ref={dropdownRef}
              className="notification-dropdown absolute right-0 top-full z-50 mt-2 w-[340px] rounded-xl border border-border bg-surface-1 shadow-xl"
              role="dialog"
              aria-label={t('a11y.notifications')}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
                <span className="text-[13px] font-semibold text-foreground">
                  {t('header.notifications')}
                </span>
                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-text-secondary">
                  0
                </span>
              </div>

              <div className="mx-4 h-px bg-border" />

              {/* Empty state */}
              <div className="flex flex-col items-center gap-2.5 px-4 py-10">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-surface-2">
                  <Inbox className="h-5 w-5 text-text-tertiary" />
                </div>
                <p className="text-[13px] font-medium text-foreground">
                  {t('header.noNotifications')}
                </p>
                <p className="max-w-[240px] text-center text-[12px] leading-5 text-text-tertiary">
                  Important events and updates will appear here.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* User button */}
        <button
          onClick={() => navigate('/profile')}
          className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-hover"
          aria-label={t('a11y.profile')}
        >
          {avatarUrl ? (
            <AvatarImage
              src={avatarUrl}
              name={fullName}
              className="h-7 w-7 rounded-lg object-cover ring-1 ring-border"
            />
          ) : (
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/12 text-[11px] font-bold text-primary ring-1 ring-border">
              {initials}
            </div>
          )}
          <span className="hidden max-w-[100px] truncate text-[13px] font-medium text-foreground sm:inline">
            {fullName ?? t('common.user')}
          </span>
        </button>
      </div>
    </header>
  )
}
