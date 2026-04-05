import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  AlertCircle, Calendar, CheckCircle2, ChevronRight, Clock, HeadphonesIcon,
  Loader2, Mail, MessageSquare, Search, User, X,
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
  org_id?: string
  org_name?: string
  status: 'open' | 'in_progress' | 'resolved' | 'closed'
  priority: 'low' | 'normal' | 'high' | 'urgent'
  created_at: string
  updated_at: string
  assigned_to?: string
}

const PRIORITY_CONFIG: Record<string, { label: string; color: string }> = {
  low: { label: 'Низкий', color: 'text-gray-500 bg-gray-500/10' },
  normal: { label: 'Обычный', color: 'text-blue-500 bg-blue-500/10' },
  high: { label: 'Высокий', color: 'text-orange-500 bg-orange-500/10' },
  urgent: { label: 'Срочный', color: 'text-red-500 bg-red-500/10' },
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: typeof Clock }> = {
  open: { label: 'Открыт', color: 'text-amber-500 bg-amber-500/10', icon: AlertCircle },
  in_progress: { label: 'В работе', color: 'text-blue-500 bg-blue-500/10', icon: Clock },
  resolved: { label: 'Решён', color: 'text-green-500 bg-green-500/10', icon: CheckCircle2 },
  closed: { label: 'Закрыт', color: 'text-gray-500 bg-gray-500/10', icon: CheckCircle2 },
}

export default function PlatformSupportPage() {
  const { t } = useTranslation()
  const isSuperAdmin = useAuthStore((s) => s.isSuperAdmin)
  const platformRole = useAuthStore((s) => s.platformRole)
  const canManage = isSuperAdmin || platformRole === 'tech_support'

  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [loading, setLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [priorityFilter, setPriorityFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null)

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

  useEffect(() => { void loadTickets() }, [loadTickets])

  const filtered = useMemo(() => {
    return tickets.filter((ticket) => {
      const matchesStatus = statusFilter === 'all' || ticket.status === statusFilter
      const matchesPriority = priorityFilter === 'all' || ticket.priority === priorityFilter
      const q = search.trim().toLowerCase()
      const matchesSearch = !q ||
        ticket.subject.toLowerCase().includes(q) ||
        ticket.requester_name.toLowerCase().includes(q) ||
        ticket.requester_email.toLowerCase().includes(q)
      return matchesStatus && matchesPriority && matchesSearch
    })
  }, [tickets, statusFilter, priorityFilter, search])

  const counts = useMemo(() => ({
    all: tickets.length,
    open: tickets.filter((t) => t.status === 'open').length,
    in_progress: tickets.filter((t) => t.status === 'in_progress').length,
    resolved: tickets.filter((t) => t.status === 'resolved').length,
  }), [tickets])

  async function handleAssign(ticketId: string) {
    try {
      await api.post(`/platform/support-tickets/${ticketId}/assign`)
      toast.success('Тикет назначен на вас')
      await loadTickets()
    } catch {
      toast.error('Не удалось назначить тикет')
    }
  }

  async function handleResolve(ticketId: string) {
    try {
      await api.post(`/platform/support-tickets/${ticketId}/resolve`)
      toast.success('Тикет решён')
      await loadTickets()
      setSelectedTicket(null)
    } catch {
      toast.error('Не удалось решить тикет')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Техническая поддержка"
        description="Управление обращениями пользователей и компаний. Назначение и решение тикетов."
        eyebrow="Platform"
        badge={
          counts.open > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/20 bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-600">
              <AlertCircle className="h-3 w-3" />
              {counts.open} открыто
            </span>
          ) : undefined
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
              <p className="text-xs text-muted-foreground">Открытые</p>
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
              <p className="text-xs text-muted-foreground">В работе</p>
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
              <p className="text-xs text-muted-foreground">Решённые</p>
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
            placeholder="Поиск по теме, имени или email..."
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
              {s === 'all' ? 'Все' : STATUS_CONFIG[s]?.label || s} ({counts[s as keyof typeof counts] ?? 0})
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          {(['all', 'urgent', 'high', 'normal', 'low'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPriorityFilter(p)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                priorityFilter === p
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border bg-card text-muted-foreground hover:bg-accent'
              }`}
            >
              {p === 'all' ? 'Все приоритеты' : PRIORITY_CONFIG[p]?.label || p}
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
            title="Нет тикетов"
            description="Когда пользователи создадут обращения, они появятся здесь."
          />
        ) : (
          <div className="divide-y divide-border">
            {filtered.map((ticket) => {
              const cfg = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.open
              const StatusIcon = cfg.icon
              const prCfg = PRIORITY_CONFIG[ticket.priority] || PRIORITY_CONFIG.normal
              return (
                <div
                  key={ticket.id}
                  className="flex items-center gap-4 px-5 py-4 cursor-pointer hover:bg-accent/50 transition-colors"
                  onClick={() => setSelectedTicket(ticket)}
                >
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
                  <span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${prCfg.color}`}>
                    {prCfg.label}
                  </span>
                  <span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${cfg.color}`}>
                    <StatusIcon className="h-3 w-3" />
                    {cfg.label}
                  </span>
                  {canManage && ticket.status === 'open' && (
                    <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); handleAssign(ticket.id) }}>
                      Взять
                    </Button>
                  )}
                  {canManage && ticket.status === 'in_progress' && (
                    <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); handleResolve(ticket.id) }}
                      className="text-green-600 border-green-200 hover:bg-green-50">
                      Решить
                    </Button>
                  )}
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Ticket Detail Panel */}
      {selectedTicket && (
        <TicketDetailPanel
          ticket={selectedTicket}
          canManage={canManage}
          onAssign={handleAssign}
          onResolve={handleResolve}
          onClose={() => setSelectedTicket(null)}
        />
      )}
    </div>
  )
}

function TicketDetailPanel({
  ticket,
  canManage,
  onAssign,
  onResolve,
  onClose,
}: {
  ticket: SupportTicket
  canManage: boolean
  onAssign: (id: string) => Promise<void>
  onResolve: (id: string) => Promise<void>
  onClose: () => void
}) {
  const cfg = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.open
  const prCfg = PRIORITY_CONFIG[ticket.priority] || PRIORITY_CONFIG.normal
  const StatusIcon = cfg.icon

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border bg-card shadow-2xl animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <MessageSquare className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">{ticket.subject}</h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${cfg.color}`}>
                  <StatusIcon className="h-3 w-3" />
                  {cfg.label}
                </span>
                <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium ${prCfg.color}`}>
                  {prCfg.label}
                </span>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Requester info */}
          <div className="rounded-xl border border-border p-4 space-y-3">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Заявитель</p>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <User className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">{ticket.requester_name}</p>
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Mail className="h-3 w-3" />
                  {ticket.requester_email}
                </p>
              </div>
            </div>
            {ticket.org_name && (
              <p className="text-xs text-muted-foreground">Компания: <span className="text-foreground font-medium">{ticket.org_name}</span></p>
            )}
          </div>

          {/* Details */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-muted/20 px-3 py-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                <Calendar className="h-3.5 w-3.5" />
                Создан
              </div>
              <p className="text-sm font-medium text-foreground">
                {new Date(ticket.created_at).toLocaleString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted/20 px-3 py-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                <Clock className="h-3.5 w-3.5" />
                Обновлён
              </div>
              <p className="text-sm font-medium text-foreground">
                {new Date(ticket.updated_at).toLocaleString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>

          {ticket.assigned_to && (
            <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 flex items-center gap-2">
              <User className="h-4 w-4 text-blue-600" />
              <span className="text-sm text-blue-700">Назначен: <span className="font-medium">{ticket.assigned_to}</span></span>
            </div>
          )}

          {/* SLA indicator */}
          {ticket.status === 'open' && (
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
              <p className="text-xs font-medium text-amber-600">
                Ожидает назначения с {new Date(ticket.created_at).toLocaleDateString('ru-RU')}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-border px-6 py-4 flex items-center gap-2">
          {canManage && ticket.status === 'open' && (
            <Button onClick={() => onAssign(ticket.id)}>
              <HeadphonesIcon className="h-4 w-4 mr-1" />
              Взять в работу
            </Button>
          )}
          {canManage && ticket.status === 'in_progress' && (
            <Button onClick={() => onResolve(ticket.id)} className="bg-green-600 hover:bg-green-700 text-white">
              <CheckCircle2 className="h-4 w-4 mr-1" />
              Решить
            </Button>
          )}
          <div className="flex-1" />
          <Button variant="outline" onClick={onClose}>Закрыть</Button>
        </div>
      </div>
    </div>
  )
}
