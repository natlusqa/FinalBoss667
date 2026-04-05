import { NavLink, useLocation, useNavigate } from 'react-router'
import {
  Moon, Sun, Settings, LogOut, PanelLeftClose, PanelLeftOpen,
  Building2, FolderKanban, UserCircle, LifeBuoy, Search,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from 'react-i18next'
import { useUiStore } from '@/stores/uiStore'
import { useAuthStore } from '@/stores/authStore'
import { useOrgStore } from '@/stores/orgStore'
import { useContextStore } from '@/stores/contextStore'
import { ContextSwitcher } from './ContextSwitcher'
import { getNavForShell, filterNavByRole } from '@/config/navigation'
import type { NavItem } from '@/config/navigation'
import { AvatarImage } from '@/components/shared/AvatarImage'

/* ── Shell icon map ── */
const SHELL_ICONS: Record<string, LucideIcon> = {
  platform: Building2,
  company: Building2,
  department: FolderKanban,
}

/* ── Shell accent colors ── */
const SHELL_ACCENT: Record<string, string> = {
  platform: 'bg-shell-platform',
  company: 'bg-shell-company',
  department: 'bg-shell-department',
}

export function ShellSidebar() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()

  /* ── Store hooks ── */
  const theme = useUiStore((s) => s.theme)
  const toggleTheme = useUiStore((s) => s.toggleTheme)
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const setSidebarCollapsed = useUiStore((s) => s.setSidebarCollapsed)
  const isDark = theme === 'dark'

  const isSuperAdmin = useAuthStore((s) => s.isSuperAdmin)
  const platformRole = useAuthStore((s) => s.platformRole)
  const fullName = useAuthStore((s) => s.fullName)
  const email = useAuthStore((s) => s.email)
  const avatarUrl = useAuthStore((s) => s.avatarUrl)
  const logout = useAuthStore((s) => s.logout)

  const { activeOrg } = useOrgStore()
  const { shell, activeProjectId } = useContextStore()

  const current = activeOrg()
  const settingsPath = current ? '/company/settings' : '/settings'
  const orgRole = current?.role ?? null
  const currentShell = shell ?? 'company'
  const isExploreDetail = location.pathname.startsWith('/explore/')

  /* ── Navigation ── */
  const rawNav = getNavForShell(currentShell)
  const filteredNav = filterNavByRole(rawNav, orgRole, isSuperAdmin, platformRole)

  const navSections = filteredNav.map((section) => ({
    ...section,
    items: section.items.map((item) => ({
      ...item,
      to: item.to.includes(':id')
        ? (activeProjectId ? item.to.replace(':id', activeProjectId) : '/department')
        : item.to,
    })),
  }))

  const initials = fullName
    ? fullName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : 'U'

  const ShellIcon = SHELL_ICONS[currentShell] ?? Building2
  const shellAccent = SHELL_ACCENT[currentShell] ?? 'bg-primary'

  function handleLogout() {
    logout()
    navigate('/login')
  }

  return (
    <aside
      className={cn(
        'shell-sidebar-surface group/sidebar relative flex h-screen flex-col transition-[width] duration-200 ease-in-out',
        collapsed ? 'w-[var(--sidebar-collapsed)]' : 'w-[var(--sidebar-width)]',
      )}
    >
      {/* ═══ Logo & Brand ═══ */}
      <div
        className={cn(
          'flex items-center gap-3 px-4 py-4',
          collapsed && 'justify-center px-2',
        )}
      >
        {/* Shell-colored icon */}
        <div className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
          shellAccent,
        )}>
          <ShellIcon className="h-[18px] w-[18px] text-white" />
        </div>

        {!collapsed && (
          <div className="min-w-0 flex-1">
            <span className="block text-[14px] font-semibold tracking-tight text-sidebar-foreground">
              Bloom OS
            </span>
            <span className="text-[11px] text-sidebar-muted">
              Enterprise Platform
            </span>
          </div>
        )}

        {!collapsed && (
          <button
            onClick={() => setSidebarCollapsed(true)}
            className="rounded-md p-1.5 text-sidebar-muted/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
            title={t('sidebar.collapse', 'Collapse sidebar')}
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* ═══ Context Switcher ═══ */}
      {!collapsed && (
        <div className="px-3 pb-2">
          <ContextSwitcher onCreateOrg={() => navigate('/dashboard')} />
        </div>
      )}

      {/* ═══ Divider ═══ */}
      <div className="mx-3 h-px bg-sidebar-border/60" />

      {/* ═══ Navigation ═══ */}
      <nav className="flex-1 overflow-y-auto scrollbar-hide px-2 pt-3 pb-2">
        {!isExploreDetail && navSections.map((section, idx) => (
          <div key={section.labelKey}>
            {/* Section label */}
            {!collapsed && (
              <div className={cn('px-3 pb-1', idx === 0 ? 'pt-0' : 'pt-5')}>
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-sidebar-muted/50">
                  {t(section.labelKey)}
                </span>
              </div>
            )}
            {collapsed && idx > 0 && (
              <div className="mx-2 my-3 h-px bg-sidebar-border/40" />
            )}

            {/* Nav items */}
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <SidebarNavItem
                  key={item.to}
                  item={item}
                  collapsed={collapsed}
                  shellAccent={shellAccent}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* ═══ Bottom Utilities ═══ */}
      <div className="mx-3 h-px bg-sidebar-border/60" />

      <div className="px-2 py-2 space-y-0.5">
        <UtilityLink to="/search" icon={Search} label={t('nav.search', 'Search')} collapsed={collapsed} />
        <UtilityLink to="/profile" icon={UserCircle} label={t('nav.personalCabinet')} collapsed={collapsed} />
        <UtilityLink to={settingsPath} icon={Settings} label={t('nav.settings')} collapsed={collapsed} />
        <UtilityLink to="/support" icon={LifeBuoy} label={t('nav.techSupport')} collapsed={collapsed} />

        {/* Theme toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          className={cn(
            'flex w-full items-center gap-2.5 rounded-md px-3 py-[7px] text-[13px] text-sidebar-muted transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground',
            collapsed && 'justify-center px-0',
          )}
          title={collapsed ? (isDark ? t('sidebar.lightMode') : t('sidebar.darkMode')) : undefined}
        >
          {isDark
            ? <Sun className="h-4 w-4 shrink-0" />
            : <Moon className="h-4 w-4 shrink-0" />
          }
          {!collapsed && (
            <span>{isDark ? t('sidebar.lightMode') : t('sidebar.darkMode')}</span>
          )}
        </button>
      </div>

      {/* ═══ User Area ═══ */}
      <div className="mx-3 h-px bg-sidebar-border/60" />

      <div className="px-3 py-3">
        <div
          className={cn(
            'flex items-center gap-2.5 rounded-lg p-2 transition-colors hover:bg-sidebar-accent/50',
            collapsed && 'justify-center p-1.5',
          )}
        >
          {/* Avatar */}
          {avatarUrl ? (
            <AvatarImage
              src={avatarUrl}
              name={fullName}
              alt="avatar"
              className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-sidebar-border"
            />
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-xs font-bold text-primary ring-1 ring-sidebar-border">
              {initials}
            </div>
          )}

          {!collapsed && (
            <>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-sidebar-foreground">
                  {fullName ?? t('common.user')}
                </p>
                <p className="truncate text-[11px] text-sidebar-muted/60">
                  {email ?? ''}
                </p>
              </div>
              <button
                onClick={handleLogout}
                className="rounded-md p-1.5 text-sidebar-muted/40 transition-colors hover:bg-destructive/10 hover:text-destructive"
                title={t('auth.logout')}
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>

        {/* Expand button when collapsed */}
        {collapsed && (
          <button
            onClick={() => setSidebarCollapsed(false)}
            className="mt-2 flex w-full items-center justify-center rounded-md py-1.5 text-sidebar-muted/40 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
            title={t('sidebar.expand', 'Expand sidebar')}
          >
            <PanelLeftOpen className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </aside>
  )
}

/* ═══════════════════════════════════════════════════
   Sub-components
   ═══════════════════════════════════════════════════ */

function SidebarNavItem({
  item,
  collapsed,
  shellAccent,
}: {
  item: NavItem
  collapsed: boolean
  shellAccent: string
}) {
  const { t } = useTranslation()

  return (
    <NavLink
      to={item.to}
      end={item.to === '/company' || item.to === '/department'}
      title={collapsed ? t(item.labelKey) : undefined}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-[13px] transition-all duration-150',
          collapsed && 'justify-center px-0',
          isActive
            ? 'bg-sidebar-accent text-sidebar-foreground font-medium'
            : 'text-sidebar-muted hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
        )
      }
    >
      {({ isActive }) => (
        <>
          {/* Active indicator — small accent bar */}
          {isActive && (
            <div
              className={cn(
                'absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full',
                shellAccent,
              )}
            />
          )}

          <div className={cn(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors',
            isActive
              ? 'text-sidebar-foreground'
              : 'text-sidebar-muted group-hover:text-sidebar-foreground',
          )}>
            <item.icon className="h-[16px] w-[16px]" />
          </div>

          {!collapsed && (
            <span className="flex-1 truncate">{t(item.labelKey)}</span>
          )}

          {!collapsed && isActive && (
            <ChevronRight className="h-3.5 w-3.5 text-sidebar-muted/40" />
          )}
        </>
      )}
    </NavLink>
  )
}

function UtilityLink({
  to,
  icon: Icon,
  label,
  collapsed,
}: {
  to: string
  icon: LucideIcon
  label: string
  collapsed: boolean
}) {
  const location = useLocation()
  const isSearchRoute = to === '/search' && (location.pathname === '/search' || location.pathname.startsWith('/explore/'))

  return (
    <NavLink
      to={to}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-2.5 rounded-md px-3 py-[7px] text-[13px] transition-all duration-150',
          collapsed && 'justify-center px-0',
          (isActive || isSearchRoute)
            ? 'bg-sidebar-accent text-sidebar-foreground font-medium'
            : 'text-sidebar-muted hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
        )
      }
    >
      <Icon className="h-4 w-4 shrink-0" />
      {!collapsed && <span className="truncate">{label}</span>}
    </NavLink>
  )
}
