import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import {
  Building2, ChevronDown, ChevronRight, Plus, User, Check,
  FolderKanban,
} from 'lucide-react'
import { useOrgStore } from '@/stores/orgStore'
import { useAuthStore } from '@/stores/authStore'
import { useContextStore } from '@/stores/contextStore'
import { useMyOrgs } from '@/hooks/useOrg'
import { cn } from '@/lib/utils'
import type { ShellType } from '@/types'
import { ROLE_LABELS, ROLE_ALLOWED_SHELLS } from '@/types'

const SHELL_META: Record<ShellType, { icon: typeof Building2; labelKey: string; color: string }> = {
  platform: { icon: Building2, labelKey: 'shell.platform', color: 'text-blue-500' },
  company: { icon: Building2, labelKey: 'shell.company', color: 'text-emerald-500' },
  department: { icon: FolderKanban, labelKey: 'shell.department', color: 'text-violet-500' },
}

export function ContextSwitcher({ onCreateOrg }: { onCreateOrg?: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { orgs, activeOrgId, setActiveOrg, activeOrg } = useOrgStore()
  const isSuperAdmin = useAuthStore((s) => s.isSuperAdmin)
  const { shell, setShell } = useContextStore()
  const [open, setOpen] = useState(false)
  const [expandedOrgId, setExpandedOrgId] = useState<string | null>(activeOrgId)
  const ref = useRef<HTMLDivElement>(null)

  useMyOrgs()

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Keep expanded org in sync with active
  useEffect(() => {
    if (activeOrgId) setExpandedOrgId(activeOrgId)
  }, [activeOrgId])

  const current = activeOrg()
  const currentRole = current?.role ?? null
  const currentShell = shell ?? 'company'
  const shellMeta = SHELL_META[currentShell] ?? SHELL_META.company
  const ShellIcon = shellMeta.icon

  // Only super_ceo can create companies
  const canCreateOrg = currentRole === 'super_ceo' || isSuperAdmin

  function handleOrgShellSwitch(orgId: string, targetShell: ShellType) {
    setActiveOrg(orgId)
    setShell(targetShell)
    setOpen(false)
    switch (targetShell) {
      case 'company': navigate('/company'); break
      case 'department': navigate('/department'); break
      case 'platform': navigate('/platform'); break
    }
  }

  function handlePersonalSwitch() {
    setActiveOrg(null)
    setOpen(false)
    navigate('/dashboard')
  }

  function handlePlatformSwitch() {
    setShell('platform')
    setOpen(false)
    navigate('/platform')
  }

  function toggleOrgExpand(orgId: string) {
    setExpandedOrgId(expandedOrgId === orgId ? null : orgId)
  }

  function getOrgShells(role: string): ShellType[] {
    const allowed = ROLE_ALLOWED_SHELLS[role as keyof typeof ROLE_ALLOWED_SHELLS] || ['company']
    // Only company and department shells inside org context
    return allowed.filter((s) => s === 'company' || s === 'department')
  }

  return (
    <div ref={ref} className="relative">
      {/* Trigger button */}
      <button
        onClick={() => setOpen(!open)}
        className={cn(
          'soft-inset-ring flex w-full items-center gap-2 rounded-2xl border px-3 py-2.5 text-sm transition-colors hover:bg-accent/70',
          'border-border/80 bg-background/85',
        )}
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <ShellIcon className={cn('h-4 w-4', shellMeta.color)} />
        </div>
        <div className="flex-1 text-left min-w-0">
          <p className="truncate font-medium text-foreground text-sm">
            {current ? current.orgName : t('orgSwitcher.personal')}
          </p>
          <div className="flex items-center gap-1.5">
            <p className="text-[10px] text-muted-foreground">
              {currentRole ? ROLE_LABELS[currentRole] : (isSuperAdmin ? t('platform.platformAccess') : '')}
            </p>
          </div>
        </div>
        <ChevronDown className={cn('h-4 w-4 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>

      {/* Dropdown */}
      {open && (
        <div className="shell-panel absolute left-0 top-full z-50 mt-2 max-h-[420px] w-full min-w-[280px] overflow-y-auto rounded-2xl">

          {/* Platform shell — only for superadmin */}
          {isSuperAdmin && (
            <>
              <div className="px-1.5 py-1.5">
                <button
                  onClick={handlePlatformSwitch}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors hover:bg-accent',
                    currentShell === 'platform' && !activeOrgId && 'bg-primary/5',
                  )}
                >
                  <Building2 className="h-4 w-4 text-blue-500" />
                  <span className="flex-1 text-left text-foreground">{t('shell.platform')}</span>
                  {currentShell === 'platform' && !activeOrgId && <Check className="h-3.5 w-3.5 text-primary" />}
                </button>
              </div>
              <div className="mx-3 h-px bg-border" />
            </>
          )}

          {/* Organization switcher */}
          <div className="px-3 pt-2.5 pb-1">
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/70">
              {t('contextSwitcher.organizations')}
            </span>
          </div>

          {/* Personal */}
          <button
            onClick={handlePersonalSwitch}
            className={cn(
              'mx-1.5 flex w-[calc(100%-0.75rem)] items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-accent',
              !activeOrgId && currentShell !== 'platform' && 'bg-primary/5',
            )}
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-muted">
              <User className="h-4 w-4 text-muted-foreground" />
            </div>
            <span className="flex-1 text-left text-foreground">{t('orgSwitcher.personal')}</span>
            {!activeOrgId && currentShell !== 'platform' && <Check className="h-4 w-4 text-primary" />}
          </button>

          {/* Org list with nested shells */}
          {orgs.map((org) => {
            const isExpanded = expandedOrgId === org.orgId
            const isActive = activeOrgId === org.orgId
            const orgShells = getOrgShells(org.role)

            return (
              <div key={org.orgId}>
                <button
                  onClick={() => toggleOrgExpand(org.orgId)}
                  className={cn(
                    'mx-1.5 flex w-[calc(100%-0.75rem)] items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-accent',
                    isActive && 'bg-primary/5',
                  )}
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10">
                    <Building2 className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex-1 text-left min-w-0">
                    <p className="truncate text-foreground">{org.orgName}</p>
                    <p className="text-[10px] text-muted-foreground">{ROLE_LABELS[org.role]}</p>
                  </div>
                  <ChevronRight className={cn(
                    'h-3.5 w-3.5 text-muted-foreground transition-transform',
                    isExpanded && 'rotate-90',
                  )} />
                </button>

                {/* Nested shells inside org */}
                {isExpanded && (
                  <div className="ml-7 mr-2 mb-1 rounded-2xl border border-border/70 bg-background/70 p-2">
                    {orgShells.map((s) => {
                      const meta = SHELL_META[s]
                      if (!meta) return null
                      const Icon = meta.icon
                      const isActiveShell = isActive && currentShell === s
                      return (
                        <button
                          key={s}
                          onClick={() => handleOrgShellSwitch(org.orgId, s)}
                          className={cn(
                            'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm transition-colors hover:bg-accent',
                            isActiveShell && 'bg-primary/8 text-primary',
                          )}
                        >
                          <Icon className={cn('h-4 w-4', meta.color)} />
                          <span className="flex-1 text-left">{t(meta.labelKey)}</span>
                          {isActiveShell && <Check className="h-3.5 w-3.5 text-primary" />}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}

          {/* Create new org — ONLY for super_ceo */}
          {canCreateOrg && (
            <>
              <div className="mx-3 h-px bg-border" />
              <button
                onClick={() => { onCreateOrg?.(); setOpen(false) }}
                className="mx-1.5 mb-1.5 flex w-[calc(100%-0.75rem)] items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-md border border-dashed border-border">
                  <Plus className="h-4 w-4" />
                </div>
                <span>{t('orgSwitcher.createOrg')}</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
