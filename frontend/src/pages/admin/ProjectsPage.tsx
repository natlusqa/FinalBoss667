import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { FolderKanban, Plus, Sparkles } from 'lucide-react'
import { useOrgStore } from '@/stores/orgStore'
import { listProjects, createProject } from '@/api/projects'
import type { Project } from '@/types'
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

export default function ProjectsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const orgId = useOrgStore((s) => s.activeOrgId)
  const org = useOrgStore((s) => s.activeOrg())
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)

  const load = useCallback(async () => {
    if (!orgId) return
    setLoading(true)
    try {
      const response = await listProjects(orgId)
      setProjects(response.data)
    } catch {
      toast.error(t('projects.loadError', 'Не удалось загрузить проекты'))
    } finally {
      setLoading(false)
    }
  }, [orgId])

  useEffect(() => {
    void load()
  }, [load])

  async function handleCreate() {
    if (!orgId || !name.trim()) return
    setCreating(true)
    try {
      await createProject(orgId, name.trim(), description.trim() || undefined)
      setName('')
      setDescription('')
      setShowCreate(false)
      toast.success(t('projects.createSuccess', 'Отдел создан'))
      await load()
    } catch {
      toast.error(t('projects.createError', 'Не удалось создать проект'))
    } finally {
      setCreating(false)
    }
  }

  const columns = useMemo<ColumnDef<Project>[]>(
    () => [
      {
        accessorKey: 'name',
        header: t('admin.projectName'),
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <p className="font-medium text-foreground">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.description || t('projects.noSummary')}
            </p>
          </div>
        ),
      },
      {
        id: 'status',
        header: t('projects.status'),
        cell: () => (
          <span className="inline-flex items-center rounded-md bg-emerald-500/10 px-2 py-1 text-xs font-medium text-emerald-600">
            {t('projects.active')}
          </span>
        ),
      },
      {
        accessorKey: 'id',
        header: t('projects.workspace'),
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.id.slice(0, 8)}...
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row }) => (
          <Button
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation()
              navigate(`/department/${row.original.id}/board`)
            }}
          >
            {t('projects.open')}
          </Button>
        ),
      },
    ],
    [navigate, t],
  )

  if (!orgId) {
    return (
      <div className="page-enter">
        <PageHeader
          title={t('projects.title')}
          description={t('admin.noOrg')}
          breadcrumbs={[
            { label: t('shell.company'), to: '/company' },
            { label: t('projects.title') },
          ]}
        />
      </div>
    )
  }

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        title={t('projects.title')}
        description={t('projects.description', { org: org?.orgName ?? t('shell.company') })}
        eyebrow={t('projects.eyebrow')}
        breadcrumbs={[
          { label: org?.orgName ?? t('shell.company'), to: '/company' },
          { label: t('projects.title') },
        ]}
        badge={
          <span className="inline-flex items-center rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-muted-foreground">
            {t('projects.activeCount', { count: projects.length })}
          </span>
        }
        actions={
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t('admin.createProject')}
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="rounded-xl border border-border bg-card p-4">
          <DataTable
            columns={columns}
            data={projects}
            loading={loading}
            searchable
            globalFilter={search}
            onGlobalFilterChange={setSearch}
            searchPlaceholder={t('projects.searchPlaceholder')}
            emptyIcon={FolderKanban}
            emptyTitle={t('projects.emptyTitle')}
            emptyDescription={t('projects.emptyDescription')}
            emptyAction={
              <Button onClick={() => setShowCreate(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t('projects.createProject')}
              </Button>
            }
            onRowClick={(project) => navigate(`/department/${project.id}/board`)}
          />
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <Sparkles className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">{t('projects.portfolioControl')}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t('projects.portfolioControlDesc')}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold text-foreground">{t('projects.whatUsersDo')}</h3>
            <div className="mt-3 space-y-3 text-sm text-muted-foreground">
              <p>{t('projects.usersDoLine1')}</p>
              <p>{t('projects.usersDoLine2')}</p>
              <p>{t('projects.usersDoLine3')}</p>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('admin.createProject')}</DialogTitle>
            <DialogDescription>
              {t('projects.createProjectDesc')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <FormField label={t('admin.projectName')} required error={!name.trim() ? t('projects.nameRequired', 'Название обязательно') : undefined}>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t('projects.namePlaceholder', 'Редизайн сайта, Мобильное приложение...')}
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-ring"
              />
            </FormField>

            <FormField label={t('admin.description', 'Описание')} hint={t('projects.descHint')}>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={4}
                placeholder={t('projects.descPlaceholder', 'О чём этот проект, кто отвечает, какой результат важен?')}
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition-colors focus:border-ring"
              />
            </FormField>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)} disabled={creating}>
              {t('common.cancel')}
            </Button>
            <Button onClick={() => void handleCreate()} disabled={creating || !name.trim()}>
              {creating ? t('common.saving') : t('common.create')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
