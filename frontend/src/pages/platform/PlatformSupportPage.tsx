import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  Clock, HeadphonesIcon, Loader2, MessageSquare, Search, CheckCircle2, AlertCircle,
} from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'
import api from '@/api/client'

interface SupportTicket {
  id: string
  subject: string
  requester_name: string
  requester_email: string
  org_name?: string
  status: 'open' | 'in_progress' | 'resolved' | 'closed'
  priority: 'low' | 'normal' | 'high' | 'urgent'
  created_at: string
  updated_at: string
  assigned_to?: string
}

const PRIORITY_COLORS: Record<string, string> = {
  low: 'text-gray-500 bg-gray-500/10',
  normal: 'text-blue-500 bg-blue-500/10',
  high: 'text-orange-500 bg-orange-500/10',
  urgent: 'text-red-500 bg-red-500/10',
}

const STATUS_CONFIG: Record<string, { color: string; icon: typeof Clock }> = {
  open: { color: 'text-amber-500 bg-amber-500/10', icon: AlertCircle },
  in_progress: { color: 'text-blue-500 bg-blue-500/10', icon: Clock },
  resolved: { color: 'text-green-500 bg-green-500/10', icon: CheckCircle2 },
  closed: { color: 'text-gray-500 bg-gray-500/10', icon: CheckCircle2 },
}

export default function PlatformSupportPage() {
  const { t } = useTranslation()
  const isSuperAdmin = useAuthStore((s) => s.isSuperAdmin)
  const platformRole = useAuthStore((s) => s.platformRole)
  const canManage = isSuperAdmin || platformRole === 'tech_support'

  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [loading, setLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [search, setSearch] = useState('')

  const loadTickets = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.get('/platform/support-tickets')
      setTickets(res.data ?? [])
    } catch {
      setTickets([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadTickets()
  }, [loadTickets])

  const filtered = useMemo(() => {
    return tickets.filter((ticket) => {
      const matchesStatus = statusFilter === 'all' || ticket.status === statusFilter
      const q = search.trim().toLowerCase()
      const matchesSearch = !q ||
        ticket.subject.toLowerCase().includes(q) ||
        ticket.requester_name.toLowerCase().includes(q) ||
        ticket.requester_email.toLowerCase().includes(q)
      return matchesStatus && matchesSearch
    })
  }, [tickets, statusFilter, search])

  const counts = useMemo(() => ({
    all: tickets.length,
    open: tickets.filter((t) => t.status === 'open').length,
    in_progress: tickets.filter((t) => t.status === 'in_progress').length,
    resolved: tickets.filter((t) => t.status === 'resolved').length,
  }), [tickets])

  async function handleAssign(ticketId: string) {
    try {
      await api.post(`/platform/support-tickets/${ticketId}/assign`)
      toast.success(t('techSupport.assigned', 'Тикет назначен на вас'))
      await loadTickets()
    } catch {
      toast.error(t('techSupport.assignError', 'Не удалось назначить тикет'))
    }
  }

  async function handleResolve(ticketId: string) {
    try {
      await api.post(`/platform/support-tickets/${ticketId}/resolve`)
      toast.success(t('techSupport.resolved', 'Тикет решён'))
      await loadTickets()
    } catch {
      toast.error(t('techSupport.resolveError', 'Не удалось решить тикет'))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('techSupport.title', 'Техническая поддержка')}
        description={t('techSupport.description', 'Управление обращениями пользователей и компаний. Назначение и решение тикетов.')}
        eyebrow={t('shell.platform')}
        badge={
          <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/20 bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-600">
            <AlertCircle className="h-3 w-3" />
            {counts.open} {t('techSupport.openTickets', 'открыто')}
          </span>
        }
      />

      {/* Stat cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10">
              <AlertCircle className="h-5 w-5 text-amber-500" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">{counts.open}</p>
              <p className="text-xs text-muted-foreground">{t('techSupport.open', 'Открытые')}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10">
              <Clock className="h-5 w-5 text-blue-500" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">{counts.in_progress}</p>
              <p className="text-xs text-muted-foreground">{t('techSupport.inProgress', 'В работе')}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/10">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground">{counts.resolved}</p>
              <p className="text-xs text-muted-foreground">{t('techSupport.resolved', 'Решённые')}</p>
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
            placeholder={t('techSupport.searchPlaceholder', 'Поиск по теме, имени или email...')}
            className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm placeholder:text-muted-foreground focus:border-ring focus:outline-none"
          />
        </div>
        <div className="flex gap-1">
          {(['all', 'open', 'in_progress', 'resolved'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === s
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border bg-card text-muted-foreground hover:bg-accent'
              }`}
            >
              {s === 'all' ? t('common.all', 'Все') : t(`techSupport.${s}`, s)} ({counts[s as keyof typeof counts] ?? 0})
            </button>
          ))}
        </div>
      </div>

      {/* Tickets list */}
      <div className="rounded-xl border border-border bg-card">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={HeadphonesIcon}
            title={t('techSupport.empty', 'Нет тикетов')}
            description={t('techSupport.emptyDesc', 'Когда пользователи создадут обращения, они появятся здесь.')}
          />
        ) : (
          <div className="divide-y divide-border">
            {filtered.map((ticket) => {
              const cfg = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.open
              const StatusIcon = cfg.icon
              return (
                <div key={ticket.id} className="flex items-center gap-4 px-5 py-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                    <MessageSquare className="h-5 w-5 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground">{ticket.subject}</p>
                    <p className="text-xs text-muted-foreground">
                      {ticket.requester_name} · {ticket.requester_email}
                      {ticket.org_name && ` · ${ticket.org_name}`}
                    </p>
                  </div>
                  <span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${PRIORITY_COLORS[ticket.priority]}`}>
                    {ticket.priority}
                  </span>
                  <span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${cfg.color}`}>
                    <StatusIcon className="h-3 w-3" />
                    {ticket.status}
                  </span>
                  {canManage && ticket.status === 'open' && (
                    <Button size="sm" variant="outline" onClick={() => handleAssign(ticket.id)}>
                      {t('techSupport.assign', 'Взять')}
                    </Button>
                  )}
                  {canManage && ticket.status === 'in_progress' && (
                    <Button size="sm" variant="outline" onClick={() => handleResolve(ticket.id)}
                      className="text-green-600 border-green-200 hover:bg-green-50">
                      {t('techSupport.resolve', 'Решить')}
                    </Button>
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
