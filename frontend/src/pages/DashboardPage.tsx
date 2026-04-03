import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useNavigate } from 'react-router'
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  FileBarChart,
  FolderOpen,
  ListTodo,
  Loader2,
  MessageSquare,
  Send,
  Star,
  User,
} from 'lucide-react'
import type { Task, Project } from '@/types'
import { ROLE_DEFAULT_SHELL } from '@/types'
import type { ShellType } from '@/types'
import { useAuthStore } from '@/stores/authStore'
import { useOrgStore } from '@/stores/orgStore'
import { useContextStore } from '@/stores/contextStore'
import { useMyOrgs } from '@/hooks/useOrg'
import { OnboardingFlow } from '@/components/shared/OnboardingFlow'
import { listTodayTasks } from '@/api/tasks'
import { listProjects } from '@/api/projects'
import { createDailyReport } from '@/api/dailyReports'
import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatCard } from '@/components/shared/StatCard'
import { ActivityItem } from '@/components/shared/ActivityItem'
import { Button } from '@/components/ui/button'

function PersonalDashboard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const fullName = useAuthStore((s) => s.fullName)
  const { orgs, setActiveOrg } = useOrgStore()
  const [onboardingDismissed, setOnboardingDismissed] = useState(
    () => localStorage.getItem('onboarding-dismissed') === 'true',
  )

  const handleDismissOnboarding = useCallback(() => {
    localStorage.setItem('onboarding-dismissed', 'true')
    setOnboardingDismissed(true)
  }, [])

  if (orgs.length === 0 && !onboardingDismissed) {
    return <OnboardingFlow onDismiss={handleDismissOnboarding} />
  }

  const quickLinks = [
    { label: t('nav.profile'), description: 'Личный профиль, настройки и история активности', icon: User, to: '/profile' },
    { label: t('nav.vacancies'), description: 'Поиск вакансий и карьерные возможности', icon: Briefcase, to: '/vacancies' },
    { label: t('nav.messenger'), description: 'Диалоги, каналы и рабочие обсуждения', icon: MessageSquare, to: '/messenger' },
    { label: t('nav.ratings'), description: 'Рейтинги, оценки и внутренняя репутация', icon: Star, to: '/ratings' },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('dashboard.welcomeBack')}
        description="Личный вход в платформу: ваши компании, quick actions и стартовые шаги перед переходом в рабочий shell."
        eyebrow="Personal workspace"
      />

      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.14em] text-text-tertiary">Personal mode</p>
            <h2 className="text-xl font-semibold text-foreground">{fullName ?? t('dashboard.welcome')}</h2>
            <p className="text-sm text-muted-foreground">
              Рабочее пространство до выбора компании или переключения в org shell.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background px-4 py-3 text-sm text-muted-foreground">
            Компаний в доступе: <span className="font-medium text-foreground">{orgs.length}</span>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-foreground">{t('dashboard.myCompanies')}</h3>
            <p className="text-sm text-muted-foreground">Выберите контекст компании для перехода в рабочий shell.</p>
          </div>
        </div>

        <div className="space-y-2">
          {orgs.map((org) => (
            <button
              key={org.orgId}
              onClick={() => setActiveOrg(org.orgId)}
              className="flex w-full items-center justify-between rounded-xl border border-border px-4 py-3 text-left transition-colors hover:bg-accent"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-sm font-semibold text-primary">
                  {org.orgName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{org.orgName}</p>
                  <p className="text-xs text-muted-foreground capitalize">{org.role}</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-foreground">{t('dashboard.quickActions')}</h3>
          <p className="text-sm text-muted-foreground">Дополнительные рабочие входы до выбора организации.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {quickLinks.map((link) => (
            <button
              key={link.to}
              onClick={() => navigate(link.to)}
              className="flex items-start gap-3 rounded-xl border border-border px-4 py-4 text-left transition-colors hover:bg-accent"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <link.icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{link.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">{link.description}</p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}

function OrgDashboard() {
  const { t } = useTranslation()
  const { activeOrgId, activeOrg } = useOrgStore()
  const orgId = activeOrgId!
  const current = activeOrg()
  const navigate = useNavigate()

  const [tasks, setTasks] = useState<Task[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [loadingTasks, setLoadingTasks] = useState(false)
  const [reportContent, setReportContent] = useState('')
  const [selectedProject, setSelectedProject] = useState('')
  const [sendingReport, setSendingReport] = useState(false)

  useEffect(() => {
    setLoadingTasks(true)
    listTodayTasks(orgId)
      .then(({ data }) => setTasks(data))
      .catch(() => toast.error(t('dashboard.failedLoadTasks')))
      .finally(() => setLoadingTasks(false))

    listProjects(orgId)
      .then(({ data }) => setProjects(data))
      .catch(() => {})
  }, [orgId, t])

  const completed = tasks.filter((task) => task.status === 'done' || task.status === 'completed').length

  async function handleSendReport() {
    if (!selectedProject || !reportContent.trim()) return
    setSendingReport(true)
    try {
      await createDailyReport(orgId, {
        project_id: selectedProject,
        content: reportContent.trim(),
      })
      toast.success(t('dashboard.reportSent'))
      setReportContent('')
    } catch {
      toast.error(t('dashboard.failedSendReport'))
    } finally {
      setSendingReport(false)
    }
  }

  const quickActions = [
    { label: t('dashboard.viewReports'), description: 'Отчёты, аналитика и экспорт', icon: FileBarChart, to: '/reports' },
    { label: t('dashboard.viewProfile'), description: 'Личный профиль и пользовательские настройки', icon: User, to: '/profile' },
  ]

  const activity = useMemo(
    () => [
      { actor: { name: current?.orgName ?? 'Org workspace' }, action: 'собрал текущую сводку', target: `${tasks.length} задач`, timestamp: 'Сегодня' },
      { actor: { name: 'Project workspace' }, action: 'обновил пул активных проектов', target: `${projects.length} проектов`, timestamp: 'Сегодня' },
      { actor: { name: 'Daily reports' }, action: 'ожидает отправку отчёта', target: selectedProject ? 'Проект выбран' : 'Проект не выбран', timestamp: 'Сейчас' },
    ],
    [current?.orgName, projects.length, selectedProject, tasks.length],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title={current?.orgName ?? t('dashboard.organization')}
        description="Локальный org dashboard со сводкой задач, проектами и ежедневной отчётностью до перехода в role-based shell."
        eyebrow="Organization"
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard icon={ListTodo} label={t('dashboard.totalTasks')} value={tasks.length} />
        <StatCard icon={CheckCircle2} label={t('dashboard.completedToday')} value={completed} />
        <StatCard icon={FolderOpen} label={t('dashboard.activeProjects')} value={projects.length} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.95fr)]">
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-foreground">{t('dashboard.todayTasks')}</h3>
            <p className="text-sm text-muted-foreground">Краткая сводка ежедневной операционной работы.</p>
          </div>
          {loadingTasks ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          ) : tasks.length === 0 ? (
            <EmptyState
              icon={ListTodo}
              title={t('dashboard.noTasks')}
              description="Задачи на сегодня появятся здесь."
            />
          ) : (
            <div className="space-y-2">
              {tasks.map((task) => (
                <div key={task.id} className="rounded-xl border border-border px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{task.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{task.description || 'Без дополнительного описания'}</p>
                    </div>
                    <span className="rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-primary">{task.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-foreground">{t('dashboard.dailyReport')}</h3>
            <p className="text-sm text-muted-foreground">Отправка ежедневного отчёта по выбранному проекту.</p>
          </div>
          <div className="space-y-3">
            <select
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:border-ring focus:outline-none"
            >
              <option value="">{t('dashboard.selectProject')}</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>{project.name}</option>
              ))}
            </select>
            <textarea
              rows={4}
              placeholder={t('dashboard.whatWasDoneToday')}
              value={reportContent}
              onChange={(e) => setReportContent(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none resize-none"
            />
            <Button onClick={handleSendReport} disabled={sendingReport || !selectedProject}>
              {sendingReport ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Send className="mr-1.5 h-4 w-4" />}
              {sendingReport ? t('dashboard.sending') : t('dashboard.sendReport')}
            </Button>
          </div>
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.9fr)]">
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-foreground">{t('dashboard.quickActions')}</h3>
            <p className="text-sm text-muted-foreground">Вспомогательные разделы для ежедневной работы.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {quickActions.map((action) => (
              <button
                key={action.to}
                onClick={() => navigate(action.to)}
                className="flex items-start gap-3 rounded-xl border border-border px-4 py-4 text-left transition-colors hover:bg-accent"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <action.icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{action.label}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{action.description}</p>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-foreground">Recent changes</h3>
            <p className="text-sm text-muted-foreground">Короткая лента событий текущего org context.</p>
          </div>
          <div className="space-y-3">
            {activity.map((item, index) => (
              <ActivityItem
                key={`${item.target}-${index}`}
                actor={item.actor}
                action={item.action}
                target={item.target}
                timestamp={item.timestamp}
              />
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const { activeOrgId } = useOrgStore()
  useMyOrgs()

  if (activeOrgId) {
    return <RoleRedirectDashboard />
  }

  return <PersonalDashboard />
}

const SHELL_ROUTES: Record<ShellType, string> = {
  platform: '/platform',
  company: '/company',
  department: '/department',
}

function RoleRedirectDashboard() {
  const { activeOrg } = useOrgStore()
  const navigate = useNavigate()
  const { setShell } = useContextStore()

  useEffect(() => {
    const current = activeOrg()
    if (!current) return

    const targetShell = ROLE_DEFAULT_SHELL[current.role]
    setShell(targetShell)
    navigate(SHELL_ROUTES[targetShell] || '/company', { replace: true })
  }, [activeOrg, navigate, setShell])

  return (
    <div className="flex h-64 items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
    </div>
  )
}
