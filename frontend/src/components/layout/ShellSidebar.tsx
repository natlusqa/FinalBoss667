import { NavLink, useLocation, useNavigate } from 'react-router'
import {
  Moon, Sun, Settings, LogOut, PanelLeftClose,
  Building2, FolderKanban, UserCircle, LifeBuoy, Search, Sparkles,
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

export function ShellSidebar() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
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

  // Get navigation for current shell, filtered by role
  const rawNav = getNavForShell(currentShell)
  const filteredNav = filterNavByRole(rawNav, orgRole, isSuperAdmin, platformRole)

  // Replace :id placeholders with actual project id; if no project selected, link to project selector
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

  function handleLogout() {
    logout()
    navigate('/login')
  }

  // Shell visual indicator
  const shellColors: Record<string, string> = {
    platform: 'border-shell-platform/20',
    company: 'border-shell-company/20',
    department: 'border-shell-project/20',
  }

  const shellIcons: Record<string, LucideIcon> = {
    platform: Building2,
    company: Building2,
    department: FolderKanban,
  }

  const ShellIcon = shellIcons[currentShell] ?? Building2

  return (
    <aside
      className={cn(
        'shell-sidebar-surface group/sidebar relative flex h-screen flex-col border-r transition-[width] duration-200 ease-in-out',
        shellColors[currentShell] || 'border-border',
        collapsed ? 'w-[60px]' : 'w-[260px]',
      )}
    >
      {/* Logo + collapse toggle */}
      <div className="px-3 pt-4 pb-3">
        {!collapsed && (
          <div className="mb-3 rounded-2xl border border-border/70 bg-background/75 p-3 soft-inset-ring">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,rgba(79,70,229,0.95),rgba(99,102,241,0.78),rgba(16,185,129,0.55))]"
                  title={collapsed ? 'ProjectsControl' : undefined}
                >
                  <ShellIcon className="h-4 w-4 text-primary-foreground" />
                </div>
                <div>
                  <span className="block text-[15px] font-semibold tracking-tight text-foreground">
                    ProjectsControl
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Workspace OS
                  </span>
                </div>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); setSidebarCollapsed(true) }}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                title={t('sidebar.collapse', 'Collapse sidebar')}
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-primary/6 px-3 py-2">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span className="text-[12px] text-foreground">
                Единое пространство для HR, recruitment и operations
              </span>
            </div>
          </div>
        )}

        <div className={cn('flex items-center gap-3', collapsed && 'justify-center w-full')}>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary" title={collapsed ? 'ProjectsControl' : undefined}>
            <ShellIcon className="h-4 w-4 text-primary-foreground" />
          </div>
          {collapsed && <span className="sr-only">ProjectsControl</span>}
        </div>
      </div>

      {/* Context Switcher */}
      {!collapsed && (
        <div className="px-3 pb-2">
          <ContextSwitcher onCreateOrg={() => navigate('/dashboard')} />
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2 pt-1">
        {!isExploreDetail && navSections.map((section, idx) => (
          <div key={section.labelKey}>
            {!collapsed && (
              <div className="px-3 pt-4 pb-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-muted-foreground/70">
                  {t(section.labelKey)}
                </span>
              </div>
            )}
            {collapsed && idx > 0 && <div className="my-2 mx-2 h-px bg-border" />}
            <div className="space-y-0.5">
              {section.items.map((item) => (
                <ShellNavLink key={item.to} item={item} collapsed={collapsed} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom utilities */}
      <div className="border-t border-border px-2 py-3 space-y-0.5">
        {/* Search */}
        <SidebarLink to="/search" icon={Search} label={t('nav.search', 'Поиск')} collapsed={collapsed} />
        {/* Personal Cabinet — always visible */}
        <SidebarLink to="/profile" icon={UserCircle} label={t('nav.personalCabinet')} collapsed={collapsed} />
        <SidebarLink to={settingsPath} icon={Settings} label={t('nav.settings')} collapsed={collapsed} />
        <SidebarLink to="/support" icon={LifeBuoy} label={t('nav.techSupport')} collapsed={collapsed} />

        <button
          type="button"
          onClick={toggleTheme}
          className={cn(
            'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
            collapsed && 'justify-center px-0',
          )}
          title={collapsed ? (isDark ? t('sidebar.lightMode') : t('sidebar.darkMode')) : undefined}
        >
          {isDark ? <Sun className="h-4 w-4 shrink-0" /> : <Moon className="h-4 w-4 shrink-0" />}
          {!collapsed && <span>{isDark ? t('sidebar.lightMode') : t('sidebar.darkMode')}</span>}
        </button>
      </div>

      {/* User area */}
      <div className="border-t border-border px-2 py-3">
        <div
          className={cn('rounded-2xl border border-border/70 bg-background/75 p-2.5 soft-inset-ring', collapsed ? 'flex justify-center' : 'flex items-center gap-2.5')}
          title={collapsed ? (fullName ?? t('common.user')) : undefined}
        >
          {avatarUrl ? (
            <AvatarImage src={avatarUrl} name={fullName} alt="avatar" className="h-8 w-8 shrink-0 rounded-full object-cover" />
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
              {initials}
            </div>
          )}
          {!collapsed && (
            <>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-foreground">{fullName ?? t('common.user')}</p>
                <p className="truncate text-[11px] text-muted-foreground">{email ?? ''}</p>
              </div>
              <button onClick={handleLogout} className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground" title={t('auth.logout')}>
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
        {collapsed && (
          <button
            onClick={() => setSidebarCollapsed(false)}
            className="mt-2 flex w-full items-center justify-center rounded-md py-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            title={t('sidebar.expand', 'Expand sidebar')}
          >
            <PanelLeftClose className="h-3.5 w-3.5 rotate-180" />
          </button>
        )}
      </div>
    </aside>
  )
}

function ShellNavLink({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const { t } = useTranslation()

  return (
    <NavLink
      to={item.to}
      end={item.to === '/company' || item.to === '/department'}
      title={collapsed ? t(item.labelKey) : undefined}
      className={({ isActive }) =>
        cn(
          'group flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[13px] transition-all',
          collapsed && 'justify-center px-0',
          isActive
            ? 'bg-primary/9 text-primary font-medium shadow-[0_12px_24px_-20px_rgba(79,70,229,0.95)]'
            : 'text-muted-foreground hover:bg-accent hover:text-foreground',
        )
      }
    >
      <div className={cn(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors',
        collapsed ? '' : 'bg-background/80 group-hover:bg-background',
      )}>
        <item.icon className="h-4 w-4 shrink-0" />
      </div>
      {!collapsed && (
        <span className="flex-1 truncate">{t(item.labelKey)}</span>
      )}
    </NavLink>
  )
}

function SidebarLink({ to, icon: Icon, label, collapsed }: {
  to: string; icon: LucideIcon; label: string; collapsed: boolean
}) {
  const location = useLocation()
  const isSearchRoute = to === '/search' && (location.pathname === '/search' || location.pathname.startsWith('/explore/'))

  return (
    <NavLink
      to={to}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        cn(
          'group flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[13px] transition-all',
          collapsed && 'justify-center px-0',
          (isActive || isSearchRoute)
            ? 'bg-primary/9 text-primary font-medium shadow-[0_12px_24px_-20px_rgba(79,70,229,0.95)]'
            : 'text-muted-foreground hover:bg-accent hover:text-foreground',
        )
      }
    >
      <div className={cn(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors',
        collapsed ? '' : 'bg-background/80 group-hover:bg-background',
      )}>
        <Icon className="h-4 w-4 shrink-0" />
      </div>
      {!collapsed && <span className="truncate">{label}</span>}
    </NavLink>
  )
}
