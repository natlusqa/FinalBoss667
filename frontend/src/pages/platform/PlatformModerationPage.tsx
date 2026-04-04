import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  Building2, CheckCircle2, Clock, Loader2, Scale, Search, XCircle,
} from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'
import api from '@/api/client'

interface ModerationItem {
  id: string
  org_id: string
  org_name: string
  type: 'creation' | 'edit' | 'content'
  status: 'pending' | 'approved' | 'rejected'
  submitted_at: string
  reviewed_at?: string
  reviewer_id?: string
  details?: string
}

export default function PlatformModerationPage() {
  const { t } = useTranslation()
  const isSuperAdmin = useAuthStore((s) => s.isSuperAdmin)
  const platformRole = useAuthStore((s) => s.platformRole)
  const canModerate = isSuperAdmin || platformRole === 'moderator'

  const [items, setItems] = useState<ModerationItem[]>([])
  const [loading, setLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [processingId, setProcessingId] = useState<string | null>(null)

  const loadItems = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.get('/platform/moderation')
      setItems(res.data ?? [])
    } catch {
      // API may not be ready yet — show empty state
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadItems()
  }, [loadItems])

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter
      const q = search.trim().toLowerCase()
      const matchesSearch = !q || item.org_name.toLowerCase().includes(q) || item.type.includes(q)
      return matchesStatus && matchesSearch
    })
  }, [items, statusFilter, search])

  const counts = useMemo(() => ({
    all: items.length,
    pending: items.filter((i) => i.status === 'pending').length,
    approved: items.filter((i) => i.status === 'approved').length,
    rejected: items.filter((i) => i.status === 'rejected').length,
  }), [items])

  async function handleAction(id: string, action: 'approve' | 'reject') {
    setProcessingId(id)
    try {
      await api.post(`/platform/moderation/${id}/${action}`)
      toast.success(action === 'approve'
        ? t('moderation.approved', 'Одобрено')
        : t('moderation.rejected', 'Отклонено'))
      await loadItems()
    } catch {
      toast.error(t('moderation.actionError', 'Не удалось выполнить действие'))
    } finally {
      setProcessingId(null)
    }
  }

  const statusConfig: Record<string, { label: string; icon: typeof Clock; color: string }> = {
    pending: { label: t('moderation.pending', 'На модерации'), icon: Clock, color: 'text-amber-500 bg-amber-500/10' },
    approved: { label: t('moderation.approved', 'Одобрено'), icon: CheckCircle2, color: 'text-green-500 bg-green-500/10' },
    rejected: { label: t('moderation.rejected', 'Отклонено'), icon: XCircle, color: 'text-red-500 bg-red-500/10' },
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('moderation.title', 'Модерация')}
        description={t('moderation.description', 'Проверка и одобрение заявок на создание и изменение компаний.')}
        eyebrow={t('shell.platform')}
        badge={
          <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/20 bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-600">
            <Clock className="h-3 w-3" />
            {counts.pending} {t('moderation.pendingCount', 'ожидает')}
          </span>
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('moderation.searchPlaceholder', 'Поиск по названию компании...')}
            className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm placeholder:text-muted-foreground focus:border-ring focus:outline-none"
          />
        </div>
        <div className="flex gap-1">
          {(['all', 'pending', 'approved', 'rejected'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === s
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border bg-card text-muted-foreground hover:bg-accent'
              }`}
            >
              {s === 'all' ? t('common.all', 'Все') : statusConfig[s].label} ({counts[s]})
            </button>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10">
              <Clock className="h-5 w-5 text-amber-500" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">{counts.pending}</p>
              <p className="text-xs text-muted-foreground">{t('moderation.pending', 'На модерации')}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/10">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">{counts.approved}</p>
              <p className="text-xs text-muted-foreground">{t('moderation.approved', 'Одобрено')}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-500/10">
              <XCircle className="h-5 w-5 text-red-500" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">{counts.rejected}</p>
              <p className="text-xs text-muted-foreground">{t('moderation.rejected', 'Отклонено')}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Items list */}
      <div className="rounded-xl border border-border bg-card">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Scale}
            title={t('moderation.empty', 'Нет заявок на модерацию')}
            description={t('moderation.emptyDesc', 'Когда компании подадут заявки на создание или изменение, они появятся здесь.')}
          />
        ) : (
          <div className="divide-y divide-border">
            {filtered.map((item) => {
              const cfg = statusConfig[item.status]
              const StatusIcon = cfg.icon
              return (
                <div key={item.id} className="flex items-center gap-4 px-5 py-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                    <Building2 className="h-5 w-5 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground">{item.org_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.type === 'creation' && t('moderation.typeCreation', 'Создание компании')}
                      {item.type === 'edit' && t('moderation.typeEdit', 'Редактирование')}
                      {item.type === 'content' && t('moderation.typeContent', 'Контент')}
                      {' · '}
                      {new Date(item.submitted_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${cfg.color}`}>
                    <StatusIcon className="h-3 w-3" />
                    {cfg.label}
                  </span>
                  {canModerate && item.status === 'pending' && (
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleAction(item.id, 'approve')}
                        disabled={processingId === item.id}
                        className="text-green-600 border-green-200 hover:bg-green-50"
                      >
                        {processingId === item.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleAction(item.id, 'reject')}
                        disabled={processingId === item.id}
                        className="text-red-600 border-red-200 hover:bg-red-50"
                      >
                        <XCircle className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
