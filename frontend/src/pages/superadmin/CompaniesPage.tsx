import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Building2, Loader2, Plus, ShieldCheck, ShieldOff, Users, Briefcase, Calendar, Hash, Globe, X } from 'lucide-react'
import { listOrgs, suspendOrg, activateOrg } from '@/api/adminPlatform'
import { useCreateOrg, useMyOrgs } from '@/hooks/useOrg'
import { useAuthStore } from '@/stores/authStore'
import type { Org, OrgWithRole } from '@/types'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'

interface NormalizedOrg {
  id: string
  name: string
  join_code: string
  industry?: string
  is_active: boolean
  description?: string
  website?: string
  owner_id?: string
  max_members?: number
}

function normalizeOrg(org: Org | OrgWithRole): NormalizedOrg {
  return {
    id: org.id,
    name: org.name,
    join_code: org.join_code,
    industry: org.industry,
    is_active: org.is_active !== false,
    description: org.description,
    website: org.website,
    owner_id: org.owner_id,
    max_members: org.max_members,
  }
}

export default function CompaniesPage() {
  const { t } = useTranslation()
  const isSuperAdmin = useAuthStore((s) => s.isSuperAdmin)
  const createOrgMutation = useCreateOrg()
  const myOrgsQuery = useMyOrgs()
  const [newCompanyName, setNewCompanyName] = useState('')
  const [platformOrgs, setPlatformOrgs] = useState<Org[]>([])
  const [platformLoading, setPlatformLoading] = useState(false)
  const [selectedOrg, setSelectedOrg] = useState<NormalizedOrg | null>(null)

  const loadPlatformOrgs = useCallback(async () => {
    if (!isSuperAdmin) return
    setPlatformLoading(true)
    try {
      const response = await listOrgs()
      setPlatformOrgs(response.data)
    } catch {
      toast.error(t('superadmin.loadError'))
    } finally {
      setPlatformLoading(false)
    }
  }, [isSuperAdmin, t])

  useEffect(() => {
    if (isSuperAdmin) {
      void loadPlatformOrgs()
    }
  }, [isSuperAdmin, loadPlatformOrgs])

  const orgs = useMemo(
    () => (isSuperAdmin ? platformOrgs.map(normalizeOrg) : (myOrgsQuery.data ?? []).map(normalizeOrg)),
    [isSuperAdmin, myOrgsQuery.data, platformOrgs],
  )

  const loading = isSuperAdmin ? platformLoading : myOrgsQuery.isLoading

  async function handleCreateCompany() {
    if (!newCompanyName.trim()) return
    try {
      await createOrgMutation.mutateAsync(newCompanyName.trim())
      setNewCompanyName('')
      toast.success(t('dashboard.orgCreated'))
      if (isSuperAdmin) {
        await loadPlatformOrgs()
      }
    } catch {
      toast.error(t('dashboard.failedCreateOrg'))
    }
  }

  async function handleSuspend(orgId: string) {
    try {
      await suspendOrg(orgId)
      toast.success(t('superadmin.orgSuspended'))
      await loadPlatformOrgs()
    } catch {
      toast.error(t('superadmin.suspendError'))
    }
  }

  async function handleActivate(orgId: string) {
    try {
      await activateOrg(orgId)
      toast.success(t('superadmin.orgActivated'))
      await loadPlatformOrgs()
    } catch {
      toast.error(t('superadmin.activateError'))
    }
  }

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        title={t('superadmin.companies')}
        description={isSuperAdmin ? t('superadmin.companiesDesc') : t('superadmin.myCompaniesDesc')}
        eyebrow={t('shell.platform')}
        actions={
          <div className="flex items-center gap-2">
            <input
              value={newCompanyName}
              onChange={(event) => setNewCompanyName(event.target.value)}
              placeholder={t('superadmin.companyNamePlaceholder')}
              className="h-9 min-w-[240px] rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
            />
            <Button onClick={handleCreateCompany} disabled={!newCompanyName.trim() || createOrgMutation.isPending}>
              {createOrgMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {t('superadmin.createCompany')}
            </Button>
          </div>
        }
      />

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : orgs.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={t('superadmin.noCompanies')}
            description={t('superadmin.noCompaniesDesc')}
            action={
              <Button onClick={handleCreateCompany} disabled={!newCompanyName.trim() || createOrgMutation.isPending}>
                {t('superadmin.createFirstCompany')}
              </Button>
            }
          />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">{t('superadmin.name')}</th>
                <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">{t('superadmin.code')}</th>
                <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">{t('superadmin.industry')}</th>
                <th className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">{t('superadmin.status')}</th>
                <th className="px-4 py-2 text-right text-xs font-medium text-muted-foreground">{t('common.actions', 'Действия')}</th>
              </tr>
            </thead>
            <tbody>
              {orgs.map((org) => (
                <tr
                  key={org.id}
                  className="border-b border-border last:border-0 hover:bg-accent/50 cursor-pointer transition-colors"
                  onClick={() => setSelectedOrg(org)}
                >
                  <td className="px-4 py-2 font-medium text-foreground">{org.name}</td>
                  <td className="px-4 py-2 font-mono text-xs text-muted-foreground">{org.join_code}</td>
                  <td className="px-4 py-2 text-muted-foreground">{org.industry || '—'}</td>
                  <td className="px-4 py-2">
                    {org.is_active ? (
                      <span className="inline-flex items-center rounded-full bg-green-100 dark:bg-green-900/30 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">
                        {t('superadmin.active')}
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-red-100 dark:bg-red-900/30 px-2 py-0.5 text-xs font-medium text-red-700 dark:text-red-400">
                        {t('superadmin.suspended')}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {isSuperAdmin ? (
                      <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                        {org.is_active ? (
                          <button
                            onClick={() => handleSuspend(org.id)}
                            className="flex items-center gap-1 rounded-md bg-red-100 dark:bg-red-900/20 px-2 py-1 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-900/30"
                          >
                            <ShieldOff className="h-3 w-3" />
                            {t('superadmin.suspend')}
                          </button>
                        ) : (
                          <button
                            onClick={() => handleActivate(org.id)}
                            className="flex items-center gap-1 rounded-md bg-green-100 dark:bg-green-900/20 px-2 py-1 text-xs font-medium text-green-700 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/30"
                          >
                            <ShieldCheck className="h-3 w-3" />
                            {t('superadmin.activate')}
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">{t('superadmin.createdBySuperCeo')}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Company Detail Modal */}
      {selectedOrg && (
        <CompanyDetailModal org={selectedOrg} onClose={() => setSelectedOrg(null)} />
      )}
    </div>
  )
}

function CompanyDetailModal({ org, onClose }: { org: NormalizedOrg; onClose: () => void }) {
  const { t } = useTranslation()

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative z-10 w-full max-w-lg mx-4 rounded-2xl border border-border bg-card shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Building2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">{org.name}</h2>
              <p className="text-xs text-muted-foreground">
                {org.is_active
                  ? t('superadmin.active', 'Активна')
                  : t('superadmin.suspended', 'Приостановлена')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-5 space-y-4">
          {org.description && (
            <p className="text-sm text-muted-foreground">{org.description}</p>
          )}

          <div className="grid grid-cols-2 gap-4">
            <InfoItem
              icon={Hash}
              label={t('superadmin.code', 'Код для вступления')}
              value={org.join_code}
              mono
            />
            <InfoItem
              icon={Briefcase}
              label={t('superadmin.industry', 'Отрасль')}
              value={org.industry || '—'}
            />
            <InfoItem
              icon={Users}
              label={t('companyDetail.maxMembers', 'Макс. сотрудников')}
              value={org.max_members ? String(org.max_members) : '∞'}
            />
            <InfoItem
              icon={Calendar}
              label={t('companyDetail.status', 'Статус')}
              value={org.is_active ? t('superadmin.active') : t('superadmin.suspended')}
              statusColor={org.is_active ? 'text-green-500' : 'text-red-500'}
            />
            {org.website && (
              <InfoItem
                icon={Globe}
                label={t('companyDetail.website', 'Сайт')}
                value={org.website}
              />
            )}
            {org.owner_id && (
              <InfoItem
                icon={Users}
                label="CEO"
                value={org.owner_id.slice(0, 8) + '...'}
                mono
              />
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-border px-6 py-4">
          <Button variant="outline" className="w-full" onClick={onClose}>
            {t('common.close', 'Закрыть')}
          </Button>
        </div>
      </div>
    </div>
  )
}

function InfoItem({ icon: Icon, label, value, mono, statusColor }: {
  icon: typeof Building2
  label: string
  value: string
  mono?: boolean
  statusColor?: string
}) {
  return (
    <div className="rounded-xl border border-border bg-muted/20 px-3 py-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <p className={`text-sm font-medium ${statusColor || 'text-foreground'} ${mono ? 'font-mono' : ''}`}>
        {value}
      </p>
    </div>
  )
}
