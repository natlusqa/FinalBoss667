import { useEffect, useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { useNavigate } from 'react-router'
import {
  Briefcase, Building2, Calendar, CheckCircle2, ClipboardCheck,
  CreditCard, FolderKanban, FolderOpen, ListTodo, Loader2, Shield,
  Users, ArrowRight, Zap, TrendingUp, TrendingDown, Clock,
  ChevronRight, Activity, DollarSign, UserPlus, AlertTriangle,
  BarChart3, Target, FileCheck, Bell, Eye, Percent, Heart,
  type LucideIcon,
} from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useOrgStore } from '@/stores/orgStore'
import { listTodayTasks } from '@/api/tasks'
import { listProjects } from '@/api/projects'
import type { Task, Project, OrgRole } from '@/types'
import { ROLE_LABELS } from '@/types'
import { EmptyState } from '@/components/shared/EmptyState'
import { cn } from '@/lib/utils'

/* ═══════════════════════════════════════════════════
   ROLE CONFIG
   ═══════════════════════════════════════════════════ */

const ROLE_META: Record<string, { subtitle: string; accent: string; badge: string; gradient: string; greeting: string }> = {
  founder: {
    subtitle: 'Strategic overview',
    accent: 'text-role-founder',
    badge: 'role-badge-founder',
    gradient: 'from-amber-500/8 via-card to-orange-500/5',
    greeting: 'Your company at a glance',
  },
  ceo: {
    subtitle: 'Executive command center',
    accent: 'text-role-ceo',
    badge: 'role-badge-ceo',
    gradient: 'from-blue-500/8 via-card to-indigo-500/5',
    greeting: 'Executive command center',
  },
  hr: {
    subtitle: 'People operations hub',
    accent: 'text-role-hr',
    badge: 'role-badge-hr',
    gradient: 'from-pink-500/8 via-card to-rose-500/5',
    greeting: 'People operations overview',
  },
  recruiter: {
    subtitle: 'Recruitment & hiring',
    accent: 'text-role-hr',
    badge: 'role-badge-hr',
    gradient: 'from-pink-500/8 via-card to-rose-500/5',
    greeting: 'Recruitment pipeline',
  },
  hiring_manager: {
    subtitle: 'Interviews & offers',
    accent: 'text-role-hr',
    badge: 'role-badge-hr',
    gradient: 'from-pink-500/8 via-card to-rose-500/5',
    greeting: 'Hiring overview',
  },
  accountant: {
    subtitle: 'Financial operations',
    accent: 'text-role-accounting',
    badge: 'role-badge-accounting',
    gradient: 'from-emerald-500/8 via-card to-green-500/5',
    greeting: 'Financial overview',
  },
  team_lead: {
    subtitle: 'Team management',
    accent: 'text-primary',
    badge: 'role-badge-employee',
    gradient: 'from-blue-500/6 via-card to-violet-500/4',
    greeting: 'Team dashboard',
  },
  project_manager: {
    subtitle: 'Project delivery',
    accent: 'text-primary',
    badge: 'role-badge-employee',
    gradient: 'from-blue-500/6 via-card to-violet-500/4',
    greeting: 'Project delivery hub',
  },
  developer: {
    subtitle: 'Development workspace',
    accent: 'text-primary',
    badge: 'role-badge-employee',
    gradient: 'from-blue-500/6 via-card to-violet-500/4',
    greeting: 'Your workspace',
  },
  member: {
    subtitle: 'Workspace',
    accent: 'text-primary',
    badge: 'role-badge-employee',
    gradient: 'from-blue-500/6 via-card to-slate-500/4',
    greeting: 'Your workspace',
  },
}

function getRoleMeta(role: OrgRole | null) {
  return ROLE_META[role ?? 'member'] ?? ROLE_META.member
}

/* ═══════════════════════════════════════════════════
   GREETING
   ═══════════════════════════════════════════════════ */

function getGreeting(): string {
  const h = new Date().getHours()
  if (h < 6) return 'Good night'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

/* ═══════════════════════════════════════════════════
   ROLE-SPECIFIC KPI CONFIGS
   ═══════════════════════════════════════════════════ */

interface KpiConfig {
  icon: LucideIcon
  label: string
  value: string
  trend?: { value: number; label: string }
  color: string
}

function getKpisForRole(role: OrgRole | null, tasks: Task[], projects: Project[]): KpiConfig[] {
  const completed = tasks.filter((t) => t.status === 'done' || t.status === 'completed').length
  const inProgress = tasks.filter((t) => t.status === 'in_progress').length

  if (role === 'founder' || role === 'ceo') {
    return [
      { icon: Users, label: 'Team Members', value: '—', trend: { value: 12, label: 'vs last month' }, color: 'blue' },
      { icon: FolderKanban, label: 'Active Projects', value: String(projects.length), trend: { value: 8, label: 'vs last month' }, color: 'violet' },
      { icon: CheckCircle2, label: 'Tasks Completed', value: String(completed), trend: { value: 15, label: 'today' }, color: 'green' },
      { icon: Target, label: 'OKR Progress', value: '72%', trend: { value: 5, label: 'on track' }, color: 'amber' },
    ]
  }

  if (role === 'hr' || role === 'recruiter' || role === 'hiring_manager') {
    return [
      { icon: UserPlus, label: 'Open Positions', value: '—', color: 'pink' },
      { icon: Users, label: 'Total Employees', value: '—', trend: { value: 3, label: 'this month' }, color: 'blue' },
      { icon: ClipboardCheck, label: 'Pending Approvals', value: '—', color: 'amber' },
      { icon: Heart, label: 'Team Satisfaction', value: '—', color: 'red' },
    ]
  }

  if (role === 'accountant') {
    return [
      { icon: DollarSign, label: 'Monthly Revenue', value: '—', trend: { value: 18, label: 'vs last month' }, color: 'green' },
      { icon: CreditCard, label: 'Pending Invoices', value: '—', color: 'amber' },
      { icon: Percent, label: 'Collection Rate', value: '—', color: 'blue' },
      { icon: AlertTriangle, label: 'Overdue', value: '—', color: 'red' },
    ]
  }

  // Default for team_lead, developer, member, etc.
  return [
    { icon: ListTodo, label: 'My Tasks', value: String(tasks.length), color: 'blue' },
    { icon: CheckCircle2, label: 'Completed', value: String(completed), color: 'green' },
    { icon: FolderKanban, label: 'Projects', value: String(projects.length), color: 'violet' },
    { icon: Clock, label: 'In Progress', value: String(inProgress), color: 'amber' },
  ]
}

/* ═══════════════════════════════════════════════════
   QUICK ACTIONS
   ═══════════════════════════════════════════════════ */

function getQuickActions(role: OrgRole | null, t: TFunction) {
  const actions: { label: string; description: string; icon: LucideIcon; to: string }[] = []

  if (role === 'ceo' || role === 'founder') {
    actions.push(
      { label: t('company.managePeople'), description: 'People directory & org structure', icon: Users, to: '/company/people' },
      { label: t('company.viewApprovals'), description: 'Approvals & critical requests', icon: ClipboardCheck, to: '/company/approvals' },
      { label: t('company.manageProjects'), description: 'Project portfolio & risks', icon: FolderKanban, to: '/company/projects' },
      { label: t('tariffs.title'), description: 'Subscription, billing & limits', icon: CreditCard, to: '/company/subscription' },
      { label: t('company.manageRoles', 'Roles & Permissions'), description: 'Access policies & restrictions', icon: Shield, to: '/company/roles' },
    )
  }

  if (role === 'hr') {
    actions.push(
      { label: t('company.hrWorkspace'), description: 'HR processes & documents', icon: Briefcase, to: '/company/hr' },
      { label: t('company.managePeople'), description: 'Employee directory & statuses', icon: Users, to: '/company/people' },
      { label: t('company.viewApprovals'), description: 'HR approvals & signatures', icon: ClipboardCheck, to: '/company/approvals' },
      { label: t('company.schedules', 'Schedule'), description: 'Leave calendar & schedules', icon: Calendar, to: '/company/hr/leave' },
    )
  }

  if (role === 'recruiter') {
    actions.push(
      { label: 'Vacancies', description: 'Job postings & candidate pipeline', icon: Briefcase, to: '/vacancies' },
      { label: t('company.hrWorkspace'), description: 'People ops & HR processes', icon: Users, to: '/company/hr' },
      { label: t('company.managePeople'), description: 'Hiring team & members', icon: Users, to: '/company/people' },
    )
  }

  if (role === 'hiring_manager') {
    actions.push(
      { label: 'My Vacancies', description: 'Positions, interviews & offers', icon: Briefcase, to: '/vacancies' },
      { label: t('company.managePeople'), description: 'Key hiring participants', icon: Users, to: '/company/people' },
      { label: t('company.myProjects', 'My Projects'), description: 'Delivery team & projects', icon: FolderKanban, to: '/company/projects' },
    )
  }

  if (role === 'accountant') {
    actions.push(
      { label: t('tariffs.title'), description: 'Billing, invoices & limits', icon: CreditCard, to: '/company/subscription' },
      { label: t('nav.documents', 'Documents'), description: 'Financial & legal documents', icon: ClipboardCheck, to: '/company/documents' },
      { label: t('nav.reports', 'Reports'), description: 'Org reports & exports', icon: FolderOpen, to: '/reports' },
    )
  }

  if (role === 'team_lead' || role === 'project_manager') {
    actions.push(
      { label: t('company.myProjects', 'My Projects'), description: 'Timelines, risks & priorities', icon: FolderKanban, to: '/company/projects' },
      { label: t('company.myTeam', 'My Team'), description: 'Members, roles & workload', icon: Users, to: '/company/teams' },
      { label: t('company.viewPeople', 'People'), description: 'Company people directory', icon: Users, to: '/company/people' },
    )
  }

  if (role === 'developer' || role === 'member') {
    actions.push(
      { label: t('company.myProjects', 'My Projects'), description: 'Active projects & boards', icon: FolderKanban, to: '/company/projects' },
      { label: t('company.viewPeople', 'People'), description: 'Team & colleagues', icon: Users, to: '/company/people' },
    )
  }

  return actions
}

/* ═══════════════════════════════════════════════════
   ACTION COLORS
   ═══════════════════════════════════════════════════ */

const ACTION_STYLES = [
  { icon: 'icon-blue', hover: 'hover:border-blue-500/20' },
  { icon: 'icon-green', hover: 'hover:border-emerald-500/20' },
  { icon: 'icon-violet', hover: 'hover:border-violet-500/20' },
  { icon: 'icon-amber', hover: 'hover:border-amber-500/20' },
  { icon: 'icon-cyan', hover: 'hover:border-cyan-500/20' },
  { icon: 'icon-red', hover: 'hover:border-red-500/20' },
  { icon: 'icon-pink', hover: 'hover:border-pink-500/20' },
  { icon: 'icon-orange', hover: 'hover:border-orange-500/20' },
]

/* ═══════════════════════════════════════════════════
   SPARKLINE
   ═══════════════════════════════════════════════════ */

function MiniSparkline({ data, color = '#3B82F6' }: { data: number[]; color?: string }) {
  const max = Math.max(...data)
  const min = Math.min(...data)
  const range = max - min || 1
  const w = 80
  const h = 28
  const points = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w
    const y = h - ((v - min) / range) * (h - 4) - 2
    return `${x},${y}`
  }).join(' ')

  return (
    <svg width={w} height={h} className="shrink-0 opacity-70">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  )
}

/* ═══════════════════════════════════════════════════
   MAIN DASHBOARD
   ═══════════════════════════════════════════════════ */

export default function CompanyDashboard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const fullName = useAuthStore((s) => s.fullName)
  const { activeOrgId, activeOrg } = useOrgStore()
  const orgId = activeOrgId!
  const current = activeOrg()
  const role = current?.role ?? null
  const meta = getRoleMeta(role)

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

  const completed = tasks.filter((t) => t.status === 'done' || t.status === 'completed').length
  const quickActions = getQuickActions(role, t)
  const upcomingTasks = tasks.slice(0, 6)
  const kpis = useMemo(() => getKpisForRole(role, tasks, projects), [role, tasks, projects])

  // Fake sparkline data per KPI
  const sparklines = useMemo(() => [
    [12, 19, 15, 22, 18, 25, 28],
    [8, 12, 10, 15, 14, 18, 16],
    [5, 8, 12, 10, 15, 18, 20],
    [30, 35, 32, 40, 38, 42, 45],
  ], [])

  const sparkColors: Record<string, string> = {
    blue: '#3B82F6',
    green: '#10B981',
    violet: '#8B5CF6',
    amber: '#F59E0B',
    pink: '#EC4899',
    red: '#EF4444',
    cyan: '#06B6D4',
    orange: '#F97316',
  }

  if (!activeOrgId) {
    return (
      <EmptyState
        icon={Building2}
        title={t('company.noOrgSelected')}
        description={t('company.selectOrgHint')}
        action={
          <button
            onClick={() => navigate('/dashboard')}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            {t('company.goToDashboard', 'Go to dashboard')}
          </button>
        }
      />
    )
  }

  return (
    <div className="page-enter space-y-5">

      {/* ═══ Welcome Banner ═══ */}
      <section className={cn(
        'relative overflow-hidden rounded-xl border border-border bg-gradient-to-br p-6',
        meta.gradient,
      )}>
        {/* Decorative blobs */}
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/5 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-12 -left-12 h-36 w-36 rounded-full bg-success/5 blur-3xl" />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            {/* Company icon */}
            <div className="icon-container icon-container-lg icon-blue rounded-xl">
              <Building2 className="h-6 w-6" />
            </div>

            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  {current?.orgName ?? t('shell.company')}
                </h1>
                {role && (
                  <span className={cn('role-badge', meta.badge)}>
                    {ROLE_LABELS[role]}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] text-text-secondary">
                {meta.greeting}
              </p>
            </div>
          </div>

          {/* Time-based greeting */}
          <div className="rounded-lg border border-border/60 bg-surface-0/60 px-4 py-2.5 backdrop-blur-sm">
            <p className="text-[13px] text-foreground">
              <span className="text-text-tertiary">{getGreeting()},</span>{' '}
              <span className="font-semibold">{fullName || 'User'}</span>
            </p>
            <p className="text-[11px] text-text-tertiary mt-0.5">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </p>
          </div>
        </div>
      </section>

      {/* ═══ KPI Cards Row ═══ */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi, i) => {
          const Icon = kpi.icon
          const iconClass = `icon-${kpi.color}`
          return (
            <div
              key={kpi.label}
              className="stat-card relative overflow-hidden"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              {/* Corner glow */}
              <div
                className="pointer-events-none absolute right-0 top-0 h-20 w-20 rounded-full opacity-40"
                style={{ background: `radial-gradient(circle at top right, ${sparkColors[kpi.color] || sparkColors.blue}22, transparent 70%)` }}
              />

              <div className="relative flex items-start justify-between">
                <div className={cn('icon-container icon-container-md rounded-lg', iconClass)}>
                  <Icon className="h-5 w-5" />
                </div>
                <MiniSparkline data={sparklines[i] || sparklines[0]} color={sparkColors[kpi.color] || sparkColors.blue} />
              </div>

              <div className="relative mt-3">
                <p className="text-[1.75rem] font-bold tracking-tight leading-none text-foreground">
                  {loading ? '...' : kpi.value}
                </p>
                <p className="mt-1.5 text-[11px] font-medium text-text-secondary">{kpi.label}</p>
                {kpi.trend && (
                  <div className="mt-1.5 flex items-center gap-1">
                    <div className={cn(
                      'flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold',
                      kpi.trend.value >= 0 ? 'bg-success-muted text-success' : 'bg-destructive-muted text-destructive',
                    )}>
                      {kpi.trend.value >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                      {Math.abs(kpi.trend.value)}%
                    </div>
                    <span className="text-[10px] text-text-tertiary">{kpi.trend.label}</span>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* ═══ Role-Specific Insights (Founder/CEO only) ═══ */}
      {(role === 'founder' || role === 'ceo') && (
        <div className="grid gap-3 sm:grid-cols-3">
          <InsightCard
            icon={FileCheck}
            iconColor="icon-amber"
            title="Pending Approvals"
            value="—"
            action={{ label: 'Review', to: '/company/approvals' }}
          />
          <InsightCard
            icon={UserPlus}
            iconColor="icon-pink"
            title="Join Requests"
            value="—"
            action={{ label: 'View', to: '/company/join-requests' }}
          />
          <InsightCard
            icon={Bell}
            iconColor="icon-blue"
            title="Notifications"
            value="—"
            action={{ label: 'Open', to: '/company/notifications' }}
          />
        </div>
      )}

      {/* ═══ HR Insights ═══ */}
      {(role === 'hr' || role === 'recruiter') && (
        <div className="grid gap-3 sm:grid-cols-3">
          <InsightCard
            icon={UserPlus}
            iconColor="icon-green"
            title="New Hires (30d)"
            value="—"
            action={{ label: 'View', to: '/company/people' }}
          />
          <InsightCard
            icon={Calendar}
            iconColor="icon-amber"
            title="On Leave Today"
            value="—"
            action={{ label: 'Calendar', to: '/company/hr/leave' }}
          />
          <InsightCard
            icon={ClipboardCheck}
            iconColor="icon-violet"
            title="Pending Onboarding"
            value="—"
            action={{ label: 'HR Workspace', to: '/company/hr' }}
          />
        </div>
      )}

      {/* ═══ Main Grid: Tasks + Quick Actions ═══ */}
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">

        {/* Tasks panel */}
        <section className="enterprise-card rounded-xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="icon-container icon-container-sm icon-blue rounded-md">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-[14px] font-semibold text-foreground">{t('dashboard.todayTasks')}</h3>
                <p className="text-[12px] text-text-tertiary">Tasks requiring attention today</p>
              </div>
            </div>
            {tasks.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-text-tertiary">
                  {completed}/{tasks.length} done
                </span>
                <div className="h-1.5 w-20 rounded-full bg-surface-2 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-success transition-all duration-500"
                    style={{ width: tasks.length > 0 ? `${(completed / tasks.length) * 100}%` : '0%' }}
                  />
                </div>
              </div>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          ) : upcomingTasks.length === 0 ? (
            <EmptyPanel
              icon={ListTodo}
              title={t('dashboard.noTasks')}
              description={t('dashboard.noTasksDesc', 'Tasks for today will appear here')}
            />
          ) : (
            <div className="space-y-1.5">
              {upcomingTasks.map((task, i) => (
                <TaskRow key={task.id} task={task} index={i} />
              ))}
            </div>
          )}
        </section>

        {/* Quick actions panel */}
        <section className="enterprise-card rounded-xl p-5">
          <div className="mb-4 flex items-center gap-3">
            <div className="icon-container icon-container-sm icon-violet rounded-md">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-[14px] font-semibold text-foreground">{t('dashboard.quickActions')}</h3>
              <p className="text-[12px] text-text-tertiary">Role-specific shortcuts</p>
            </div>
          </div>

          {quickActions.length === 0 ? (
            <EmptyPanel
              icon={ClipboardCheck}
              title="No quick actions"
              description="No shortcuts configured for your role yet."
            />
          ) : (
            <div className="space-y-1">
              {quickActions.map((action, i) => {
                const style = ACTION_STYLES[i % ACTION_STYLES.length]
                return (
                  <button
                    key={action.to}
                    onClick={() => navigate(action.to)}
                    className={cn(
                      'group flex w-full items-center gap-3 rounded-lg border border-border/60 px-3.5 py-3 text-left transition-all',
                      'hover:bg-surface-hover hover:-translate-y-px hover:shadow-sm',
                      style.hover,
                    )}
                  >
                    <div className={cn('icon-container icon-container-sm rounded-md', style.icon)}>
                      <action.icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-foreground">{action.label}</p>
                      <p className="text-[11px] text-text-tertiary line-clamp-1">{action.description}</p>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-text-quaternary group-hover:text-text-tertiary transition-colors" />
                  </button>
                )
              })}
            </div>
          )}
        </section>
      </div>

      {/* ═══ Projects + Activity ═══ */}
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">

        {/* Projects */}
        <section className="enterprise-card rounded-xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="icon-container icon-container-sm icon-green rounded-md">
                <FolderKanban className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-[14px] font-semibold text-foreground">{t('company.myProjects', 'Projects')}</h3>
                <p className="text-[12px] text-text-tertiary">Active company projects</p>
              </div>
            </div>
            {projects.length > 0 && (
              <button
                onClick={() => navigate('/company/projects')}
                className="flex items-center gap-1 text-[12px] font-medium text-primary hover:text-primary-hover transition-colors"
              >
                View all
                <ChevronRight className="h-3 w-3" />
              </button>
            )}
          </div>

          {projects.length === 0 ? (
            <EmptyPanel
              icon={FolderKanban}
              title="No projects yet"
              description="Projects will appear here once created."
            />
          ) : (
            <div className="space-y-1.5">
              {projects.slice(0, 5).map((project) => (
                <button
                  key={project.id}
                  onClick={() => navigate(`/department/${project.id}/board`)}
                  className="group flex w-full items-center justify-between gap-3 rounded-lg border border-border/60 px-4 py-3 text-left transition-all hover:bg-surface-hover hover:-translate-y-px hover:shadow-sm hover:border-border-hover"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-foreground group-hover:text-primary transition-colors">
                      {project.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-text-tertiary line-clamp-1">
                      {project.description || 'No description'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="status-dot status-dot-active" />
                    <span className="text-[11px] font-medium text-success">Active</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Activity feed */}
        <section className="enterprise-card rounded-xl p-5">
          <div className="mb-4 flex items-center gap-3">
            <div className="icon-container icon-container-sm icon-amber rounded-md">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-[14px] font-semibold text-foreground">Recent Activity</h3>
              <p className="text-[12px] text-text-tertiary">Company events</p>
            </div>
          </div>

          <EmptyPanel
            icon={Activity}
            title="No recent activity"
            description="Events will appear automatically."
          />
        </section>
      </div>

      {/* ═══ Team Health (Founder/CEO) ═══ */}
      {(role === 'founder' || role === 'ceo') && (
        <section className="enterprise-card rounded-xl p-5">
          <div className="mb-5 flex items-center gap-3">
            <div className="icon-container icon-container-sm icon-cyan rounded-md">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-[14px] font-semibold text-foreground">Department Overview</h3>
              <p className="text-[12px] text-text-tertiary">Team health & workload across departments</p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { name: 'Engineering', members: '—', tasks: '—', health: 92, color: 'bg-blue-500' },
              { name: 'Marketing', members: '—', tasks: '—', health: 85, color: 'bg-orange-500' },
              { name: 'Sales', members: '—', tasks: '—', health: 78, color: 'bg-emerald-500' },
              { name: 'Operations', members: '—', tasks: '—', health: 88, color: 'bg-violet-500' },
            ].map((dept) => (
              <div key={dept.name} className="rounded-lg border border-border/60 p-4 hover:bg-surface-hover transition-colors">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-[13px] font-semibold text-foreground">{dept.name}</h4>
                  <span className={cn(
                    'text-[10px] font-bold px-1.5 py-0.5 rounded',
                    dept.health >= 90 ? 'bg-success-muted text-success' :
                    dept.health >= 80 ? 'bg-warning-muted text-warning' :
                    'bg-destructive-muted text-destructive',
                  )}>
                    {dept.health}%
                  </span>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-text-tertiary">Members</span>
                    <span className="text-text-secondary font-medium">{dept.members}</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-text-tertiary">Active Tasks</span>
                    <span className="text-text-secondary font-medium">{dept.tasks}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface-2 overflow-hidden">
                    <div
                      className={cn('h-full rounded-full transition-all duration-700', dept.color)}
                      style={{ width: `${dept.health}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

/* ═══════════════════════════════════════════════════
   SUB-COMPONENTS
   ═══════════════════════════════════════════════════ */

function InsightCard({
  icon: Icon,
  iconColor,
  title,
  value,
  action,
}: {
  icon: LucideIcon
  iconColor: string
  title: string
  value: string
  action: { label: string; to: string }
}) {
  const navigate = useNavigate()
  return (
    <div className="enterprise-card rounded-xl p-4 flex items-center gap-4">
      <div className={cn('icon-container icon-container-md rounded-lg shrink-0', iconColor)}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] text-text-tertiary font-medium">{title}</p>
        <p className="text-lg font-bold text-foreground leading-tight">{value}</p>
      </div>
      <button
        onClick={() => navigate(action.to)}
        className="flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-medium text-primary bg-primary/5 hover:bg-primary/10 transition-colors"
      >
        {action.label}
        <ChevronRight className="h-3 w-3" />
      </button>
    </div>
  )
}

function TaskRow({ task, index }: { task: Task; index: number }) {
  const statusStyles: Record<string, string> = {
    done: 'bg-success-muted text-success',
    completed: 'bg-success-muted text-success',
    in_progress: 'bg-primary-muted text-primary',
    todo: 'bg-surface-2 text-text-secondary',
    pending: 'bg-warning-muted text-warning',
  }

  const badgeClass = statusStyles[task.status] ?? statusStyles.todo

  return (
    <div className="group flex items-start gap-3 rounded-lg border border-border/50 px-4 py-3 transition-all hover:bg-surface-hover hover:border-border-hover">
      <div className="mt-0.5">
        <div className={cn(
          'h-2 w-2 rounded-full',
          task.status === 'done' || task.status === 'completed'
            ? 'bg-success'
            : task.status === 'in_progress'
            ? 'bg-primary'
            : 'bg-text-quaternary',
        )} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-foreground">{task.title}</p>
        {task.description && (
          <p className="mt-0.5 text-[11px] text-text-tertiary line-clamp-1">{task.description}</p>
        )}
      </div>
      <span className={cn('shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider', badgeClass)}>
        {task.status}
      </span>
    </div>
  )
}

function EmptyPanel({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon
  title: string
  description: string
}) {
  return (
    <div className="flex flex-col items-center gap-2.5 py-12">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-surface-2">
        <Icon className="h-5 w-5 text-text-quaternary" />
      </div>
      <p className="text-[13px] font-medium text-foreground">{title}</p>
      <p className="max-w-[240px] text-center text-[12px] leading-5 text-text-tertiary">
        {description}
      </p>
    </div>
  )
}
