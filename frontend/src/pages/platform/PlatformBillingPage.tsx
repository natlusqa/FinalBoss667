import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  Building2, CreditCard, DollarSign, Loader2, Search, TrendingUp,
} from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState } from '@/components/shared/EmptyState'
import api from '@/api/client'

interface CompanyBilling {
  id: string
  org_id: string
  org_name: string
  plan_name: string
  status: 'active' | 'trial' | 'expired' | 'cancelled'
  amount: number
  currency: string
  next_payment_at?: string
  last_payment_at?: string
  seats: number
  discount_percent?: number
}

interface BillingStats {
  total_revenue: number
  active_subscriptions: number
  trial_accounts: number
  expired_accounts: number
}

const STATUS_COLORS: Record<string, string> = {
  active: 'text-green-600 bg-green-500/10',
  trial: 'text-blue-600 bg-blue-500/10',
  expired: 'text-red-600 bg-red-500/10',
  cancelled: 'text-gray-600 bg-gray-500/10',
}

export default function PlatformBillingPage() {
  const { t } = useTranslation()
  const isSuperAdmin = useAuthStore((s) => s.isSuperAdmin)
  const platformRole = useAuthStore((s) => s.platformRole)
  const canManage = isSuperAdmin || platformRole === 'accounting'

  const [companies, setCompanies] = useState<CompanyBilling[]>([])
  const [stats, setStats] = useState<BillingStats>({ total_revenue: 0, active_subscriptions: 0, trial_accounts: 0, expired_accounts: 0 })
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [companiesRes, statsRes] = await Promise.allSettled([
        api.get('/platform/billing/companies'),
        api.get('/platform/billing/stats'),
      ])
      if (companiesRes.status === 'fulfilled') setCompanies(companiesRes.value.data ?? [])
      if (statsRes.status === 'fulfilled') setStats(statsRes.value.data ?? stats)
    } catch {
      // API may not be ready
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const filtered = useMemo(() => {
    return companies.filter((c) => {
      const matchesStatus = statusFilter === 'all' || c.status === statusFilter
      const q = search.trim().toLowerCase()
      const matchesSearch = !q || c.org_name.toLowerCase().includes(q) || c.plan_name.toLowerCase().includes(q)
      return matchesStatus && matchesSearch
    })
  }, [companies, statusFilter, search])

  function formatCurrency(amount: number, currency: string) {
    return new Intl.NumberFormat('ru-RU', { style: 'currency', currency }).format(amount)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('billing.title', 'Биллинг и финансы')}
        description={t('billing.description', 'Финансовое управление: подписки компаний, платежи, скидки и доходность.')}
        eyebrow={t('shell.platform')}
      />

      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/10">
              <TrendingUp className="h-5 w-5 text-green-500" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">{formatCurrency(stats.total_revenue, 'RUB')}</p>
              <p className="text-xs text-muted-foreground">{t('billing.totalRevenue', 'Общий доход')}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <CreditCard className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">{stats.active_subscriptions}</p>
              <p className="text-xs text-muted-foreground">{t('billing.activeSubscriptions', 'Активные подписки')}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10">
              <Building2 className="h-5 w-5 text-blue-500" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">{stats.trial_accounts}</p>
              <p className="text-xs text-muted-foreground">{t('billing.trialAccounts', 'Пробный период')}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-500/10">
              <DollarSign className="h-5 w-5 text-red-500" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">{stats.expired_accounts}</p>
              <p className="text-xs text-muted-foreground">{t('billing.expiredAccounts', 'Просрочены')}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('billing.searchPlaceholder', 'Поиск по компании или тарифу...')}
            className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm placeholder:text-muted-foreground focus:border-ring focus:outline-none"
          />
        </div>
        <div className="flex gap-1">
          {(['all', 'active', 'trial', 'expired', 'cancelled'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === s
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border bg-card text-muted-foreground hover:bg-accent'
              }`}
            >
              {s === 'all' ? t('common.all', 'Все') : s}
            </button>
          ))}
        </div>
      </div>

      {/* Companies table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={DollarSign}
            title={t('billing.empty', 'Нет данных по биллингу')}
            description={t('billing.emptyDesc', 'Финансовые данные компаний будут отображаться здесь.')}
          />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">{t('billing.company', 'Компания')}</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">{t('billing.plan', 'Тариф')}</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">{t('billing.amount', 'Сумма')}</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">{t('billing.seats', 'Мест')}</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">{t('billing.status', 'Статус')}</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">{t('billing.nextPayment', 'Следующий платёж')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((company) => (
                <tr key={company.id} className="border-b border-border last:border-0 hover:bg-accent/50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium text-foreground">{company.org_name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{company.plan_name}</td>
                  <td className="px-4 py-3 font-medium text-foreground">
                    {formatCurrency(company.amount, company.currency)}
                    {company.discount_percent ? (
                      <span className="ml-1 text-xs text-green-600">-{company.discount_percent}%</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{company.seats}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[company.status]}`}>
                      {company.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {company.next_payment_at ? new Date(company.next_payment_at).toLocaleDateString() : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
