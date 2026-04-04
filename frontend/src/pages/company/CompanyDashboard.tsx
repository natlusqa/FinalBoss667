import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { useNavigate } from 'react-router'
import {
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  FolderKanban,
  FolderOpen,
  ListTodo,
  Loader2,
  Shield,
  Users,
} from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useOrgStore } from '@/stores/orgStore'
import { listTodayTasks } from '@/api/tasks'
import { listProjects } from '@/api/projects'
import type { Task, Project, OrgRole } from '@/types'
import { ROLE_LABELS } from '@/types'
import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatCard } from '@/components/shared/StatCard'

function getRoleSubtitle(role: OrgRole | null, t: TFunction): string {
  switch (role) {
    case 'founder':
      return t('company.founderSubtitle', 'Обзор компании')
    case 'ceo':
      return t('company.ceoSubtitle', 'Управление компанией')
    case 'hr':
      return t('company.hrSubtitle', 'Кадровый центр')
    case 'recruiter':
      return 'Рекрутинг и вакансии'
    case 'hiring_manager':
      return 'Найм и интервью'
    case 'accountant':
      return t('company.accountantSubtitle', 'Бухгалтерия и коммерческие операции')
    case 'team_lead':
    case 'project_manager':
      return t('company.leadSubtitle', 'Управление командой')
    case 'developer':
      return t('company.devSubtitle', 'Рабочее пространство')
    case 'founder':
      return t('company.founderSubtitle', 'Обзор компании')
    default:
      return t('company.memberSubtitle', 'Рабочее пространство')
  }
}

function getQuickActions(role: OrgRole | null, t: TFunction) {
  const actions: { label: string; description: string; icon: typeof Users; to: string }[] = []

  if (role === 'ceo' || role === 'founder') {
    actions.push(
      { label: t('company.managePeople'), description: 'Сотрудники, отделы и оргструктура компании', icon: Users, to: '/company/people' },
      { label: t('company.viewApprovals'), description: 'Согласования, решения и критические запросы', icon: ClipboardCheck, to: '/company/approvals' },
      { label: t('company.manageProjects'), description: 'Портфель проектов и проектные риски', icon: FolderKanban, to: '/company/projects' },
      { label: t('tariffs.title'), description: 'Подписка, счета и коммерческие лимиты компании', icon: CreditCard, to: '/company/subscription' },
      { label: t('company.manageRoles', 'Роли и права'), description: 'Политика доступа, роли и ограничения', icon: Shield, to: '/company/roles' },
    )
  }

  if (role === 'hr') {
    actions.push(
      { label: t('company.hrWorkspace'), description: 'Кадровые процессы, отпуска и документы', icon: Briefcase, to: '/company/hr' },
      { label: t('company.managePeople'), description: 'Справочник сотрудников и статусы занятости', icon: Users, to: '/company/people' },
      { label: t('company.viewApprovals'), description: 'Кадровые согласования и документы на подпись', icon: ClipboardCheck, to: '/company/approvals' },
      { label: t('company.schedules', 'Расписание'), description: 'Отпуска, графики и кадровый календарь', icon: Calendar, to: '/company/hr/leave' },
    )
  }

  if (role === 'recruiter') {
    actions.push(
      { label: 'Вакансии', description: 'Создание вакансий, ownership и воронка кандидатов', icon: Briefcase, to: '/vacancies' },
      { label: t('company.hrWorkspace'), description: 'People ops, документы и кадровые процессы', icon: Users, to: '/company/hr' },
      { label: t('company.managePeople'), description: 'Команда найма и участники компании', icon: Users, to: '/company/people' },
    )
  }

  if (role === 'hiring_manager') {
    actions.push(
      { label: 'Мои вакансии', description: 'Требования к позициям, интервью и офферы', icon: Briefcase, to: '/vacancies' },
      { label: t('company.managePeople'), description: 'Команда и ключевые участники найма', icon: Users, to: '/company/people' },
      { label: t('company.myProjects', 'Мои проекты'), description: 'Параллельно с наймом контролируйте delivery-команду', icon: FolderKanban, to: '/company/projects' },
    )
  }

  if (role === 'accountant') {
    actions.push(
      { label: t('tariffs.title'), description: 'Подписка, счета, лимиты и коммерческие документы', icon: CreditCard, to: '/company/subscription' },
      { label: t('nav.documents', 'Документы'), description: 'Финансовые и юридические документы компании', icon: ClipboardCheck, to: '/company/documents' },
      { label: t('nav.reports', 'Отчёты'), description: 'Организационные отчеты и экспорт выгрузок', icon: FolderOpen, to: '/reports' },
    )
  }

  if (role === 'team_lead' || role === 'project_manager') {
    actions.push(
      { label: t('company.myProjects', 'Мои проекты'), description: 'Сроки, риски и приоритеты проектной работы', icon: FolderKanban, to: '/company/projects' },
      { label: t('company.myTeam', 'Моя команда'), description: 'Участники, роли и загрузка команды', icon: Users, to: '/company/teams' },
      { label: t('company.viewPeople', 'Сотрудники'), description: 'Общий people directory компании', icon: Users, to: '/company/people' },
    )
  }

  if (role === 'developer' || role === 'member') {
    actions.push(
      { label: t('company.myProjects', 'Мои проекты'), description: 'Рабочие проекты, борды и контекст задач', icon: FolderKanban, to: '/company/projects' },
      { label: t('company.viewPeople', 'Сотрудники'), description: 'Команда, контакты и коллеги по компании', icon: Users, to: '/company/people' },
    )
  }

  if (role === 'founder') {
    actions.push(
      { label: t('company.managePeople'), description: 'Сотрудники, отделы и оргструктура компании', icon: Users, to: '/company/people' },
      { label: t('company.viewApprovals'), description: 'Согласования, решения и критические запросы', icon: ClipboardCheck, to: '/company/approvals' },
      { label: t('company.manageProjects'), description: 'Портфель проектов и проектные риски', icon: FolderKanban, to: '/company/projects' },
      { label: t('tariffs.title'), description: 'Подписка, счета и коммерческие лимиты компании', icon: CreditCard, to: '/company/subscription' },
      { label: t('company.manageRoles', 'Роли и права'), description: 'Политика доступа, роли и ограничения', icon: Shield, to: '/company/roles' },
    )
  }

  return actions
}

export default function CompanyDashboard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const fullName = useAuthStore((s) => s.fullName)
  const { activeOrgId, activeOrg } = useOrgStore()
  const orgId = activeOrgId!
  const current = activeOrg()
  const role = current?.role ?? null

  const [tasks, setTasks] = useState<Task[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!orgId) return
    setLoading(true)
    Promise.all([
      listTodayTasks(orgId).then(({ data }) => setTasks(data)).catch(() => {}),
      listProjects(orgId).then(({ data }) => setProjects(data)).catch(() => {}),
    ]).finally(() => setLoading(false))
  }, [orgId])

  const completed = tasks.filter((task) => task.status === 'done' || task.status === 'completed').length
  const quickActions = getQuickActions(role, t)
  const upcomingTasks = tasks.slice(0, 6)

  if (!activeOrgId) {
    return (
      <EmptyState
        icon={Building2}
        title={t('company.noOrgSelected')}
        description={t('company.selectOrgHint')}
        action={
          <button
            onClick={() => navigate('/dashboard')}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t('company.goToDashboard', 'Перейти к выбору')}
          </button>
        }
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={current?.orgName ?? t('shell.company')}
        description="Рабочий центр компании: задачи, проекты и действия, доступные по вашей роли."
        eyebrow="Компания"
        breadcrumbs={[
          { label: current?.orgName ?? t('shell.company') },
        ]}
        badge={
          <span className="inline-flex items-center rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-muted-foreground">
            {role ? ROLE_LABELS[role] : t('common.member')}
          </span>
        }
      />

      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-[0.14em] text-text-tertiary">Рабочий режим</p>
          <h2 className="text-xl font-semibold text-foreground">{fullName ?? t('common.user')}</h2>
          <p className="text-sm text-muted-foreground">{getRoleSubtitle(role, t)}</p>
        </div>
      </section>

      {(loading || tasks.length > 0 || projects.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard icon={ListTodo} label={t('dashboard.totalTasks')} value={loading ? '—' : tasks.length} />
          <StatCard icon={CheckCircle2} label={t('dashboard.completedToday')} value={loading ? '—' : completed} />
          <StatCard icon={FolderOpen} label={t('dashboard.activeProjects')} value={loading ? '—' : projects.length} />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.95fr)]">
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-foreground">{t('dashboard.todayTasks')}</h3>
              <p className="text-sm text-muted-foreground">То, что требует внимания прямо сейчас.</p>
            </div>
          </div>
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          ) : upcomingTasks.length === 0 ? (
            <EmptyState
              icon={ListTodo}
              title={t('dashboard.noTasks')}
              description={t('dashboard.noTasksDesc', 'Задачи на сегодня появятся здесь')}
            />
          ) : (
            <div className="space-y-2">
              {upcomingTasks.map((task) => (
                <div key={task.id} className="rounded-xl border border-border px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{task.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{task.description || 'Без дополнительного описания'}</p>
                    </div>
                    <span className="rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                      {task.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-foreground">{t('dashboard.quickActions')}</h3>
            <p className="text-sm text-muted-foreground">Разделы и действия, важные именно для вашей роли.</p>
          </div>
          {quickActions.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="Нет быстрых действий"
              description="Для вашей текущей роли пока не настроены отдельные shortcuts."
            />
          ) : (
            <div className="space-y-2">
              {quickActions.map((action) => (
                <button
                  key={action.to}
                  onClick={() => navigate(action.to)}
                  className="flex w-full items-start gap-3 rounded-xl border border-border px-4 py-3 text-left transition-colors hover:bg-accent"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <action.icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground">{action.label}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{action.description}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.95fr)]">
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-foreground">{t('company.myProjects', 'Мои проекты')}</h3>
              <p className="text-sm text-muted-foreground">Текущий портфель активной работы внутри компании.</p>
            </div>
          </div>
          {projects.length === 0 ? (
            <EmptyState
              icon={FolderKanban}
              title="Проектов пока нет"
              description="Проекты компании появятся здесь после создания."
            />
          ) : (
            <div className="space-y-2">
              {projects.slice(0, 5).map((project) => (
                <button
                  key={project.id}
                  onClick={() => navigate(`/project/${project.id}`)}
                  className="flex w-full items-start justify-between gap-3 rounded-xl border border-border px-4 py-3 text-left transition-colors hover:bg-accent"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">{project.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{project.description || 'Описание проекта пока не заполнено.'}</p>
                  </div>
                  <div className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">Open</div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-foreground">Что изменилось недавно</h3>
            <p className="text-sm text-muted-foreground">Недавние события компании будут показаны здесь после появления реальных записей.</p>
          </div>
          <EmptyState
            icon={FolderOpen}
            title="Пока нет недавних изменений"
            description="Когда в компании появятся реальные задачи, проекты и события, лента обновится автоматически."
          />
        </section>
      </div>
    </div>
  )
}
