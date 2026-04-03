import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Bell, Plus, Webhook } from 'lucide-react'
import { useOrgStore } from '@/stores/orgStore'
import { listNotificationHooks, createNotificationHook, deleteNotificationHook } from '@/api/notifications'
import type { NotificationHook } from '@/types'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable, type ColumnDef } from '@/components/shared/DataTable'
import { FormField } from '@/components/shared/FormField'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export default function NotificationsPage() {
  const { t } = useTranslation()
  const orgId = useOrgStore((s) => s.activeOrgId)
  const org = useOrgStore((s) => s.activeOrg())
  const [hooks, setHooks] = useState<NotificationHook[]>([])
  const [loading, setLoading] = useState(false)
  const [url, setUrl] = useState('')
  const [event, setEvent] = useState('report_export_ready')
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)
  const [search, setSearch] = useState('')

  const load = useCallback(async () => {
    if (!orgId) return
    setLoading(true)
    try {
      const response = await listNotificationHooks(orgId)
      setHooks(response.data)
    } catch {
      toast.error(t('admin.hooksLoadError'))
    } finally {
      setLoading(false)
    }
  }, [orgId, t])

  useEffect(() => {
    void load()
  }, [load])

  async function handleCreate() {
    if (!orgId || !url.trim()) return
    setCreating(true)
    try {
      await createNotificationHook(orgId, { url: url.trim(), event_type: event })
      setUrl('')
      setShowCreate(false)
      toast.success(t('admin.hookCreated'))
      await load()
    } catch {
      toast.error(t('admin.hookCreateError'))
    } finally {
      setCreating(false)
    }
  }

  async function handleDelete(id: string) {
    if (!orgId) return
    try {
      await deleteNotificationHook(orgId, id)
      toast.success(t('admin.hookDeleted'))
      await load()
    } catch {
      toast.error(t('admin.hookDeleteError'))
    }
  }

  const filteredHooks = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return hooks
    return hooks.filter((hook) =>
      [hook.url, hook.event_type, hook.event]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    )
  }, [hooks, search])

  const columns = useMemo<ColumnDef<NotificationHook>[]>(
    () => [
      {
        id: 'url',
        header: 'Webhook',
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <p className="truncate font-medium text-foreground">{String(row.original.url ?? '—')}</p>
            <p className="text-xs text-muted-foreground">Outbound company event delivery</p>
          </div>
        ),
      },
      {
        id: 'event',
        header: 'Event',
        cell: ({ row }) => (
          <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
            {String(row.original.event_type ?? row.original.event ?? '—')}
          </span>
        ),
      },
      {
        id: 'state',
        header: 'Status',
        cell: () => (
          <span className="rounded-md bg-emerald-500/10 px-2 py-1 text-xs font-medium text-emerald-600">
            Active
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row }) => (
          <Button variant="ghost" size="sm" onClick={() => void handleDelete(String(row.original.id))}>
            Delete
          </Button>
        ),
      },
    ],
    [],
  )

  if (!orgId) {
    return (
      <div className="page-enter">
        <PageHeader
          title={t('admin.notificationHooks')}
          description={t('admin.noOrg')}
          breadcrumbs={[{ label: t('settings.title') }]}
        />
      </div>
    )
  }

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        title={t('admin.notificationHooks')}
        description={t('admin.webhookConfig')}
        eyebrow="Company settings"
        breadcrumbs={[
          { label: org?.orgName ?? t('shell.company'), to: '/company' },
          { label: t('settings.title'), to: '/company/settings' },
          { label: t('admin.notificationHooks') },
        ]}
        badge={
          <span className="inline-flex items-center rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-muted-foreground">
            {hooks.length} active hooks
          </span>
        }
        actions={
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t('admin.createHook')}
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="rounded-xl border border-border bg-card p-4">
          <DataTable
            columns={columns}
            data={filteredHooks}
            loading={loading}
            searchable
            globalFilter={search}
            onGlobalFilterChange={setSearch}
            searchPlaceholder="Search webhooks and event types..."
            emptyIcon={Webhook}
            emptyTitle="No notification hooks"
            emptyDescription="Create a webhook to push company events into external systems."
          />
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Bell className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Notification delivery</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Use hooks for exports, approvals, audit events, and operational automation across the company workspace.
              </p>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('admin.createHook')}</DialogTitle>
            <DialogDescription>
              Register a webhook endpoint to receive company event notifications.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <FormField label={t('admin.hookUrl')} required error={!url.trim() ? 'Webhook URL is required' : undefined}>
              <input
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://example.com/hooks/company"
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-ring"
              />
            </FormField>

            <FormField label={t('admin.event')}>
              <select
                value={event}
                onChange={(event) => setEvent(event.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-ring"
              >
                <option value="report_export_ready">report_export_ready</option>
                <option value="approval_created">approval_created</option>
                <option value="audit_event_created">audit_event_created</option>
              </select>
            </FormField>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)} disabled={creating}>
              {t('common.cancel')}
            </Button>
            <Button onClick={() => void handleCreate()} disabled={creating || !url.trim()}>
              {creating ? t('common.saving') : t('common.create')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
