import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  BarChart3, Loader2, Megaphone, Search, Send, TrendingUp, Users,
} from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState } from '@/components/shared/EmptyState'
import api from '@/api/client'

interface Campaign {
  id: string
  name: string
  type: 'email' | 'push' | 'banner' | 'promo'
  status: 'draft' | 'active' | 'paused' | 'completed'
  reach: number
  clicks: number
  conversions: number
  created_at: string
  started_at?: string
}

interface MarketingStats {
  total_campaigns: number
  active_campaigns: number
  total_reach: number
  avg_conversion_rate: number
}

const STATUS_COLORS: Record<string, string> = {
  draft: 'text-gray-500 bg-gray-500/10',
  active: 'text-green-600 bg-green-500/10',
  paused: 'text-amber-600 bg-amber-500/10',
  completed: 'text-blue-600 bg-blue-500/10',
}

const TYPE_LABELS: Record<string, string> = {
  email: 'Email',
  push: 'Push',
  banner: 'Баннер',
  promo: 'Промо',
}

export default function PlatformMarketingPage() {
  const { t } = useTranslation()
  const isSuperAdmin = useAuthStore((s) => s.isSuperAdmin)
  const platformRole = useAuthStore((s) => s.platformRole)
  const canManage = isSuperAdmin || platformRole === 'marketing'

  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [stats, setStats] = useState<MarketingStats>({ total_campaigns: 0, active_campaigns: 0, total_reach: 0, avg_conversion_rate: 0 })
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [campaignsRes, statsRes] = await Promise.allSettled([
        api.get('/platform/marketing/campaigns'),
        api.get('/platform/marketing/stats'),
      ])
      if (campaignsRes.status === 'fulfilled') setCampaigns(campaignsRes.value.data ?? [])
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
    return campaigns.filter((c) => {
      const matchesStatus = statusFilter === 'all' || c.status === statusFilter
      const q = search.trim().toLowerCase()
      const matchesSearch = !q || c.name.toLowerCase().includes(q)
      return matchesStatus && matchesSearch
    })
  }, [campaigns, statusFilter, search])

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('marketing.title', 'Маркетинг')}
        description={t('marketing.description', 'Управление маркетинговыми кампаниями, рассылками и промо-акциями.')}
        eyebrow={t('shell.platform')}
      />

      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Megaphone className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">{stats.total_campaigns}</p>
              <p className="text-xs text-muted-foreground">{t('marketing.totalCampaigns', 'Всего кампаний')}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/10">
              <Send className="h-5 w-5 text-green-500" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">{stats.active_campaigns}</p>
              <p className="text-xs text-muted-foreground">{t('marketing.activeCampaigns', 'Активные')}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10">
              <Users className="h-5 w-5 text-blue-500" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">{stats.total_reach.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">{t('marketing.totalReach', 'Общий охват')}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10">
              <TrendingUp className="h-5 w-5 text-amber-500" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">{stats.avg_conversion_rate.toFixed(1)}%</p>
              <p className="text-xs text-muted-foreground">{t('marketing.avgConversion', 'Ср. конверсия')}</p>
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
            placeholder={t('marketing.searchPlaceholder', 'Поиск по названию кампании...')}
            className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm placeholder:text-muted-foreground focus:border-ring focus:outline-none"
          />
        </div>
        <div className="flex gap-1">
          {(['all', 'active', 'draft', 'paused', 'completed'] as const).map((s) => (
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

      {/* Campaigns table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title={t('marketing.empty', 'Нет кампаний')}
            description={t('marketing.emptyDesc', 'Маркетинговые кампании будут отображаться здесь.')}
          />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">{t('marketing.campaignName', 'Кампания')}</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">{t('marketing.type', 'Тип')}</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">{t('marketing.reach', 'Охват')}</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">{t('marketing.clicks', 'Клики')}</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">{t('marketing.conversions', 'Конверсии')}</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-muted-foreground">{t('billing.status', 'Статус')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((campaign) => (
                <tr key={campaign.id} className="border-b border-border last:border-0 hover:bg-accent/50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium text-foreground">{campaign.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{TYPE_LABELS[campaign.type] ?? campaign.type}</td>
                  <td className="px-4 py-3 text-muted-foreground">{campaign.reach.toLocaleString()}</td>
                  <td className="px-4 py-3 text-muted-foreground">{campaign.clicks.toLocaleString()}</td>
                  <td className="px-4 py-3 text-muted-foreground">{campaign.conversions.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[campaign.status]}`}>
                      {campaign.status}
                    </span>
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
