import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import {
  Activity,
  ArrowRight,
  Building2,
  ClipboardList,
  Server,
  Shield,
} from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatCard } from '@/components/shared/StatCard'
import { EmptyState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'

export default function PlatformDashboard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const fullName = useAuthStore((s) => s.fullName)
  const isSuperAdmin = useAuthStore((s) => s.isSuperAdmin)

  const quickActions = useMemo(
    () => [
      { label: t('platform.manageCompanies'), icon: Building2, to: '/platform/companies', description: 'Реестр компаний, модулей и владельцев' },
      { label: t('platform.accessRequests'), icon: Shield, to: '/platform/access-requests', description: 'Привилегированные запросы и short-lived access' },
      { label: t('platform.reviewIncidents'), icon: ClipboardList, to: '/platform/incidents', description: 'Текущие инциденты и эскалации' },
      { label: t('platform.viewAuditLogs'), icon: Activity, to: '/platform/health', description: 'Техсостояние платформы и проверка сервисов' },
    ],
    [t],
  )

  const roleLabel = isSuperAdmin ? t('platform.superAdminAccess') : t('platform.platformAccess')

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('platform.platformConsole')}
        description="Глобальный контроль компаний, инфраструктуры, привилегированного доступа и системных событий на уровне всей платформы."
        eyebrow="Platform"
        breadcrumbs={[
          { label: t('shell.platform') },
        ]}
        badge={
          <span className="inline-flex items-center rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-muted-foreground">
            {roleLabel}
          </span>
        }
        actions={
          <Button variant="outline" onClick={() => navigate('/platform/health')}>
            <Server className="mr-1.5 h-4 w-4" />
            {t('nav.platformHealth')}
          </Button>
        }
      />

      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.14em] text-text-tertiary">{t('platform.workspaceLabel', 'Рабочий режим')}</p>
            <h2 className="text-xl font-semibold text-foreground">{fullName ?? t('common.user')}</h2>
            <p className="text-sm text-muted-foreground">
              Контроль платформы, безопасность доступа и межкомпанейная операционная устойчивость.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background px-4 py-3 text-sm text-muted-foreground">
            {t('platform.activeShell', 'Активный режим')}: <span className="font-medium text-foreground">{t('platform.platformOps', 'Операции платформы')}</span>
          </div>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Building2} label={t('platform.totalCompanies')} value="—" />
        <StatCard icon={Shield} label={t('platform.activeUsers')} value="—" />
        <StatCard icon={ClipboardList} label={t('platform.openIncidents')} value="—" />
        <StatCard icon={Server} label={t('platform.systemHealth')} value={t('platform.awaitingData', 'Ожидаются данные')} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.95fr)]">
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-4 flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold text-foreground">{t('platform.recentActivity')}</h3>
          </div>
          <EmptyState
            icon={Activity}
            title={t('platform.noRecentActivity')}
            description={t('platform.noRecentActivityDesc', 'Когда появятся реальные платформенные события, они будут отображаться здесь без демо-данных.')}
          />
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-foreground">{t('dashboard.quickActions')}</h3>
              <p className="text-sm text-muted-foreground">Ключевые входы в platform control workflows.</p>
            </div>
          </div>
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
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
