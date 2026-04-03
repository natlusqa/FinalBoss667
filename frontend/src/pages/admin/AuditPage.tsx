import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { RefreshCw, ScrollText } from 'lucide-react'
import { useOrgStore } from '@/stores/orgStore'
import { listAudit } from '@/api/audit'
import type { AuditLog } from '@/types'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable, type ColumnDef } from '@/components/shared/DataTable'
import { Button } from '@/components/ui/button'

function toText(value: unknown, fallback = '—') {
  if (value == null || value === '') return fallback
  return String(value)
}

export default function AuditPage() {
  const { t } = useTranslation()
  const orgId = useOrgStore((s) => s.activeOrgId)
  const org = useOrgStore((s) => s.activeOrg())
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')

  const load = useCallback(async () => {
    if (!orgId) return
    setLoading(true)
    try {
      const response = await listAudit(orgId)
      setLogs(response.data)
    } catch {
      toast.error(t('admin.auditLoadError'))
    } finally {
      setLoading(false)
    }
  }, [orgId, t])

  useEffect(() => {
    void load()
  }, [load])

  const columns = useMemo<ColumnDef<AuditLog>[]>(
    () => [
      {
        id: 'action',
        header: 'Action',
        cell: ({ row }) => {
          const action = toText(row.original.action, 'unknown')
          const tone =
            action.includes('delete') ? 'bg-destructive/10 text-destructive'
            : action.includes('create') ? 'bg-emerald-500/10 text-emerald-600'
            : 'bg-primary/10 text-primary'

          return (
            <span className={`inline-flex rounded-md px-2 py-1 text-xs font-medium ${tone}`}>
              {action}
            </span>
          )
        },
      },
      {
        id: 'entity',
        header: 'Object',
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <p className="font-medium text-foreground">
              {toText(row.original.entity_type)} {toText(row.original.entity_id, '').slice(0, 8)}
            </p>
            <p className="text-xs text-muted-foreground">
              {toText(row.original.source_ip, 'Source metadata unavailable')}
            </p>
          </div>
        ),
      },
      {
        id: 'actor',
        header: 'Actor',
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <p className="text-sm text-foreground">{toText(row.original.actor_id)}</p>
            <p className="text-xs text-muted-foreground">{toText(row.original.actor_role)}</p>
          </div>
        ),
      },
      {
        id: 'timestamp',
        header: 'Time',
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {row.original.created_at ? new Date(String(row.original.created_at)).toLocaleString() : '—'}
          </span>
        ),
      },
    ],
    [],
  )

  if (!orgId) {
    return (
      <div className="page-enter">
        <PageHeader
          title={t('nav.auditLog')}
          description={t('admin.noOrg')}
          breadcrumbs={[
            { label: t('shell.company'), to: '/company' },
            { label: t('nav.auditLog') },
          ]}
        />
      </div>
    )
  }

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        title={t('nav.auditLog')}
        description="Structured audit trail for company-level actions, entity changes, and access-sensitive operations."
        eyebrow="Audit trail"
        breadcrumbs={[
          { label: org?.orgName ?? t('shell.company'), to: '/company' },
          { label: t('nav.auditLog') },
        ]}
        badge={
          <span className="inline-flex items-center rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-muted-foreground">
            {logs.length} events
          </span>
        }
        actions={
          <Button variant="outline" onClick={() => void load()}>
            <RefreshCw className="mr-1.5 h-4 w-4" />
            {t('admin.refresh')}
          </Button>
        }
      />

      <div className="rounded-xl border border-border bg-card p-4">
        <DataTable
          columns={columns}
          data={logs}
          loading={loading}
          searchable
          globalFilter={search}
          onGlobalFilterChange={setSearch}
          searchPlaceholder="Search actor, action, entity, source..."
          emptyIcon={ScrollText}
          emptyTitle="No audit entries yet"
          emptyDescription="When users create, update, approve, or delete company data, the audit trail will appear here."
        />
      </div>
    </div>
  )
}
