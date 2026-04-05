import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Check, Loader2, UserPlus, X } from 'lucide-react'
import { useOrgStore } from '@/stores/orgStore'
import { listJoinRequests, approveJoinRequest, rejectJoinRequest } from '@/api/orgs'
import type { JoinRequest } from '@/types'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable, type ColumnDef } from '@/components/shared/DataTable'
import { EmptyState } from '@/components/shared/EmptyState'
import { StatCard } from '@/components/shared/StatCard'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { Button } from '@/components/ui/button'

export default function JoinRequestsPage() {
  const { t } = useTranslation()
  const orgId = useOrgStore((s) => s.activeOrgId)
  const org = useOrgStore((s) => s.activeOrg())
  const [requests, setRequests] = useState<JoinRequest[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')

  const load = useCallback(async () => {
    if (!orgId) return
    setLoading(true)
    try {
      const response = await listJoinRequests(orgId)
      setRequests(response.data)
    } catch {
      toast.error(`${t('admin.joinRequests')}: load error`)
    } finally {
      setLoading(false)
    }
  }, [orgId, t])

  useEffect(() => {
    void load()
  }, [load])

  async function handleApprove(id: string) {
    if (!orgId) return
    try {
      await approveJoinRequest(orgId, id)
      toast.success(t('admin.approveSuccess', 'Заявка одобрена'))
      void load()
    } catch {
      toast.error(t('admin.approveError', 'Не удалось одобрить заявку'))
    }
  }

  async function handleReject(id: string) {
    if (!orgId) return
    const reason = window.prompt(t('admin.rejectReasonPrompt', 'Причина отклонения (необязательно):')) ?? undefined
    try {
      await rejectJoinRequest(orgId, id, reason?.trim() || undefined)
      toast.success(t('admin.rejectSuccess', 'Заявка отклонена'))
      void load()
    } catch {
      toast.error(t('admin.rejectError', 'Не удалось отклонить заявку'))
    }
  }

  const columns = useMemo<ColumnDef<JoinRequest>[]>(
    () => [
      {
        accessorKey: 'id',
        header: 'Request',
        cell: ({ row }) => (
          <div className="space-y-1">
            <p className="font-mono text-xs text-foreground">{row.original.id}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.user_email ?? row.original.user_id}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'user_id',
        header: 'Applicant',
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-foreground">
              {row.original.user_full_name || t('admin.unknownUser', 'Пользователь')}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              {row.original.user_email ?? row.original.user_id}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <StatusBadge variant={row.original.status === 'pending' ? 'warning' : row.original.status === 'approved' ? 'success' : 'default'}>
            {row.original.status}
          </StatusBadge>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => (
          row.original.status === 'pending' ? (
            <div className="flex gap-2">
              <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => handleApprove(row.original.id)}>
                <Check className="mr-1 h-3.5 w-3.5" />
                {t('admin.approve')}
              </Button>
              <Button size="sm" variant="destructive" onClick={() => handleReject(row.original.id)}>
                <X className="mr-1 h-3.5 w-3.5" />
                {t('admin.reject')}
              </Button>
            </div>
          ) : null
        ),
      },
    ],
    [t],
  )

  if (!orgId) {
    return (
      <EmptyState
        icon={UserPlus}
        title={t('admin.joinRequests')}
        description={t('admin.noOrg')}
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin.joinRequests')}
        description="Incoming organization access requests and approval workflow."
        eyebrow="Admin"
        breadcrumbs={[
          { label: org?.orgName ?? t('shell.company'), to: '/company' },
          { label: t('admin.joinRequests') },
        ]}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={UserPlus} label="Pending requests" value={requests.filter((request) => request.status === 'pending').length} />
      </div>

      <div className="rounded-2xl border border-border bg-card p-4">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : requests.length === 0 ? (
          <EmptyState
            icon={UserPlus}
            title={t('admin.noRequests')}
            description="Join requests will appear here when users ask to join the organization."
          />
        ) : (
          <DataTable
            columns={columns}
            data={requests}
            searchable
            globalFilter={search}
            onGlobalFilterChange={setSearch}
            searchPlaceholder="Search requests by id, applicant or status..."
          />
        )}
      </div>
    </div>
  )
}
