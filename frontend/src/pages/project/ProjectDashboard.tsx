import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Clock,
  FileText,
  FolderKanban,
  Inbox,
  Kanban,
  MessageSquare,
  Users,
} from 'lucide-react'
import { useOrgStore } from '@/stores/orgStore'
import { useAuthStore } from '@/stores/authStore'
import { ROLE_LABELS } from '@/types'
import { useProject, useProjectStats, useProjectTasks } from '@/hooks/useBoard'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatCard } from '@/components/shared/StatCard'
import { ActivityItem } from '@/components/shared/ActivityItem'

export default function ProjectDashboard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { projectId } = useParams()
  const orgId = useOrgStore((s) => s.activeOrgId)
  const org = useOrgStore((s) => s.activeOrg())
  const fullName = useAuthStore((s) => s.fullName)
  const role = org?.role ?? null

  const { data: project } = useProject(orgId, projectId ?? null)
  const { data: tasks = [] } = useProjectTasks(orgId, projectId ?? null)
  const { data: stats } = useProjectStats(orgId, projectId ?? null)

  const overdue = stats?.overdue ?? 0
  const inReview = stats?.by_status?.review ?? 0
  const done = stats?.by_status?.done ?? 0

  const workspaceLinks = [
    { label: t('project.board'), description: t('project.boardDescription'), icon: Kanban, to: `/department/${projectId}/board` },
    { label: t('project.tasks'), description: t('project.tasksDescription'), icon: FolderKanban, to: `/department/${projectId}/tasks` },
    { label: t('project.members'), description: t('project.membersDescription'), icon: Users, to: `/department/${projectId}/members` },
  ]

  const managementLinks: typeof workspaceLinks = []

  const activityFeed = useMemo(() => {
    const topTasks = tasks.slice(0, 3)
    if (topTasks.length === 0) return []

    return topTasks.map((task) => ({
      id: task.id,
      action: t('project.updatedTask'),
      target: task.title,
      timestamp: task.due_date ? `Due ${task.due_date.slice(0, 10)}` : t('board.noDueDate'),
    }))
  }, [tasks])

  if (!projectId) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <FolderKanban className="mb-4 h-12 w-12 text-muted-foreground/20" />
        <h2 className="mb-2 text-lg font-semibold text-foreground">{t('project.noProjectSelected')}</h2>
        <p className="text-sm text-muted-foreground">{t('project.selectProjectHint')}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={project?.name ?? t('project.departmentWorkspace', 'Рабочее пространство отдела')}
        description={project?.description || t('project.workspaceDescription', 'Рабочее пространство: задачи, общение, файлы и контроль исполнения.')}
        eyebrow={t('project.moduleEyebrow', 'Отдел')}
        breadcrumbs={[
          { label: org?.orgName ?? t('shell.company'), to: '/company' },
          { label: t('shell.department'), to: '/department' },
          { label: project?.name ?? 'Workspace' },
        ]}
        badge={
          <span className="inline-flex items-center rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-muted-foreground">
            {role ? ROLE_LABELS[role] : t('common.user')}
          </span>
        }
      />

      {(tasks.length > 0 || overdue > 0 || inReview > 0 || done > 0) && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard icon={FolderKanban} label={t('project.totalTasks', 'Всего задач')} value={tasks.length} />
          <StatCard icon={Clock} label={t('project.overdue', 'Просрочено')} value={overdue} />
          <StatCard icon={Kanban} label={t('project.inReview', 'На проверке')} value={inReview} />
          <StatCard icon={BarChart3} label={t('project.done', 'Выполнено')} value={done} />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <SectionCard title={t('project.sections', 'Разделы отдела')}>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {workspaceLinks.map((link) => (
                <button
                  key={link.to}
                  onClick={() => navigate(link.to)}
                  className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:bg-accent"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                    <link.icon className="h-5 w-5 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground">{link.label}</p>
                    <p className="truncate text-xs text-muted-foreground">{link.description}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </button>
              ))}
            </div>
          </SectionCard>

          {managementLinks.length > 0 && (
            <SectionCard title={t('project.management', 'Управление отделом')}>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {managementLinks.map((link) => (
                  <button
                    key={link.to}
                    onClick={() => navigate(link.to)}
                    className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:bg-accent"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                      <link.icon className="h-5 w-5 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">{link.label}</p>
                      <p className="truncate text-xs text-muted-foreground">{link.description}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </button>
                ))}
              </div>
            </SectionCard>
          )}
        </div>

        <div className="space-y-6">
          <SectionCard title={t('project.recentActivity')}>
            {activityFeed.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Inbox className="mb-3 h-10 w-10 text-muted-foreground/20" />
                <p className="text-sm text-muted-foreground">{t('project.noRecentActivity')}</p>
              </div>
            ) : (
              <div className="space-y-1">
                {activityFeed.map((item) => (
                  <ActivityItem
                    key={item.id}
                    actor={{ name: fullName }}
                    action={item.action}
                    target={item.target}
                    timestamp={item.timestamp}
                  />
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  )
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <h3 className="mb-4 text-[15px] font-semibold text-foreground">{title}</h3>
      {children}
    </div>
  )
}
