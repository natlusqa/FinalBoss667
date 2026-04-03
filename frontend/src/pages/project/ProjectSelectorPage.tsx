import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { ArrowRight, FolderKanban, KanbanSquare, LayoutGrid, List, Plus } from 'lucide-react'
import { useOrgStore } from '@/stores/orgStore'
import { useProjects } from '@/hooks/useProjects'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable, type ColumnDef } from '@/components/shared/DataTable'
import { EmptyState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'
import type { Project } from '@/types'

export default function ProjectSelectorPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const activeOrgId = useOrgStore((s) => s.activeOrgId)
  const org = useOrgStore((s) => s.activeOrg())
  const { data: projects = [], isLoading } = useProjects(activeOrgId ?? '')
  const [search, setSearch] = useState('')
  const [view, setView] = useState<'grid' | 'table'>('grid')

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return projects
    return projects.filter(
      (project) =>
        project.name.toLowerCase().includes(query) ||
        (project.description || '').toLowerCase().includes(query),
    )
  }, [projects, search])

  const columns = useMemo<ColumnDef<Project>[]>(
    () => [
      {
        accessorKey: 'name',
        header: t('project.project', 'Проект'),
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <p className="font-medium text-foreground">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">{row.original.description || t('project.noDescription', 'Описание проекта пока не заполнено')}</p>
          </div>
        ),
      },
      {
        id: 'status',
        header: t('board.status', 'Статус'),
        cell: () => (
          <span className="inline-flex rounded-md bg-emerald-500/10 px-2 py-1 text-xs font-medium text-emerald-600">
            {t('project.workspaceReady', 'Готов к работе')}
          </span>
        ),
      },
      {
        id: 'board',
        header: t('project.workspace', 'Модуль'),
        cell: ({ row }) => (
          <Button
            variant="ghost"
            size="sm"
            onClick={(event) => {
              event.stopPropagation()
              navigate(`/department/${row.original.id}`)
            }}
          >
            {t('project.openWorkspace', 'Открыть')}
            <ArrowRight className="ml-1.5 h-4 w-4" />
          </Button>
        ),
      },
    ],
    [navigate, t],
  )

  if (!activeOrgId) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={t('project.selectProject', 'Выберите проект')}
          description={t('project.selectProjectNeedsCompany', 'Сначала выберите компанию, чтобы войти в модуль задач и досок.')}
          eyebrow={t('project.moduleEyebrow', 'Трелло + Jira модуль')}
          breadcrumbs={[{ label: t('shell.department') }]}
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('project.selectProject', 'Выберите проект')}
        description={t('project.workspaceEntryDescription', 'Вход в единый модуль разработки и командной работы: доска, задачи, команда, файлы, чат и контроль исполнения.')}
        eyebrow={t('project.moduleEyebrow', 'Трелло + Jira модуль')}
        breadcrumbs={[
          { label: org?.orgName ?? t('shell.company'), to: '/company' },
          { label: t('shell.department') },
        ]}
        badge={
          <span className="inline-flex items-center rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-muted-foreground">
            {t('project.projectCount', { count: projects.length })}
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <div className="hidden items-center rounded-lg border border-border bg-card p-1 sm:flex">
              <button
                onClick={() => setView('grid')}
                className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${view === 'grid' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground'}`}
                aria-label={t('project.gridView', 'Режим карточек')}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                onClick={() => setView('table')}
                className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${view === 'table' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground'}`}
                aria-label={t('project.tableView', 'Режим таблицы')}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
            <Button onClick={() => navigate('/company/projects')}>
              <Plus className="mr-1.5 h-4 w-4" />
              {t('project.createProject', 'Создать проект')}
            </Button>
          </div>
        }
      />

      {projects.length === 0 && !isLoading ? (
        <div className="rounded-xl border border-border bg-card p-6">
          <EmptyState
            icon={FolderKanban}
            title={t('project.noProjects', 'No projects')}
            description={t('project.noProjectsDesc', 'Projects will appear here once your company creates them')}
            action={
              <Button onClick={() => navigate('/company/projects')}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t('project.createProject', 'Create project')}
              </Button>
            }
          />
        </div>
      ) : view === 'table' ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="rounded-xl border border-border bg-card p-4">
            <DataTable
              columns={columns}
              data={filteredProjects}
              loading={isLoading}
              searchable
              globalFilter={search}
              onGlobalFilterChange={setSearch}
              searchPlaceholder={t('project.searchWorkspaces', 'Искать рабочие пространства проектов...')}
              emptyIcon={FolderKanban}
              emptyTitle={t('project.noMatchedProjects', 'Нет проектов по этому запросу')}
              emptyDescription={t('project.refineWorkspaceSearch', 'Уточните поиск, чтобы открыть нужный проектный модуль.')}
              onRowClick={(project) => navigate(`/department/${project.id}`)}
            />
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                  <KanbanSquare className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{t('project.workspaceEntry', 'Единый вход в модуль')}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t('project.workspaceEntryHelp', 'Этот экран связывает портфель компании с проектным модулем, где доска, задачи, файлы и чат работают вместе.')}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <h3 className="text-sm font-semibold text-foreground">{t('project.expectedFlow', 'Основной сценарий')}</h3>
              <div className="mt-3 space-y-3 text-sm text-muted-foreground">
                <p>{t('project.workspaceFlowLine1', 'Компания → список проектов → проектный модуль → доска / задачи / участники / файлы.')}</p>
                <p>{t('project.workspaceFlowLine2', 'Используйте этот экран как стабильную точку входа для разработчиков, руководителей и тех, кто контролирует исполнение.')}</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <div className="relative w-full max-w-md">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t('project.searchWorkspaces', 'Искать рабочие пространства проектов...')}
                  className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-ring"
                />
              </div>
              <div className="hidden text-xs text-muted-foreground sm:block">
                {t('project.workspaceCount', { count: filteredProjects.length, defaultValue: `${filteredProjects.length} рабочих пространств` })}
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredProjects.map((project) => (
              <button
                key={project.id}
                onClick={() => navigate(`/department/${project.id}`)}
                className="group rounded-2xl border border-border bg-card p-5 text-left transition-colors hover:border-primary/30 hover:bg-accent/20"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <KanbanSquare className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-600">
                    {t('project.workspaceReady', 'Готов к работе')}
                  </span>
                </div>

                <div className="mt-5 space-y-2">
                  <h3 className="text-base font-semibold text-foreground">{project.name}</h3>
                  <p className="line-clamp-3 text-sm leading-6 text-muted-foreground">
                    {project.description || t('project.noDescription', 'Описание проекта пока не заполнено')}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
                  <div className="text-xs text-muted-foreground">
                    {t('project.integratedWorkspace', 'Интегрированный модуль проекта')}
                  </div>
                  <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                    {t('project.openWorkspace', 'Открыть')}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
