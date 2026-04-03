import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  MessageSquare,
  User,
  XCircle,
} from 'lucide-react'
import { useOrgStore } from '@/stores/orgStore'
import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable, type ColumnDef } from '@/components/shared/DataTable'
import { StatCard } from '@/components/shared/StatCard'
import { Button } from '@/components/ui/button'

type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'escalated'
type ApprovalCategory = 'all' | 'personnel' | 'financial' | 'organizational' | 'policy'

interface ApprovalItem {
  id: string
  title: string
  category: ApprovalCategory
  status: ApprovalStatus
  requestedBy: string
  requestedAt: string
  description: string
  priority: 'low' | 'medium' | 'high' | 'critical'
}

const DEMO_APPROVALS: ApprovalItem[] = [
  {
    id: '1',
    title: 'Hiring approval: Frontend engineer',
    category: 'personnel',
    status: 'pending',
    requestedBy: 'HR Petrova',
    requestedAt: '2026-03-25T10:30:00',
    description: 'Offer package and onboarding documents are ready for final company approval.',
    priority: 'medium',
  },
  {
    id: '2',
    title: 'Server hardware purchase',
    category: 'financial',
    status: 'pending',
    requestedBy: 'SysAdmin Kozlov',
    requestedAt: '2026-03-24T14:15:00',
    description: 'Request to purchase three production servers for infrastructure expansion.',
    priority: 'high',
  },
  {
    id: '3',
    title: 'Remote work policy update',
    category: 'policy',
    status: 'pending',
    requestedBy: 'CEO',
    requestedAt: '2026-03-23T09:00:00',
    description: 'Proposal to move the company to a 3 office / 2 remote hybrid schedule.',
    priority: 'medium',
  },
  {
    id: '4',
    title: 'Create QA department',
    category: 'organizational',
    status: 'approved',
    requestedBy: 'CEO',
    requestedAt: '2026-03-20T11:00:00',
    description: 'Separate quality assurance into an independent department with its own lead.',
    priority: 'low',
  },
  {
    id: '5',
    title: 'Employee offboarding escalation',
    category: 'personnel',
    status: 'rejected',
    requestedBy: 'Team Lead Volkov',
    requestedAt: '2026-03-19T16:30:00',
    description: 'Offboarding request requires additional legal review before it can proceed.',
    priority: 'high',
  },
]

function getCategoryLabels(t: TFunction): Record<ApprovalCategory, string> {
  return {
    all: t('approvals.all'),
    personnel: t('approvals.personnel'),
    financial: t('approvals.financial'),
    organizational: t('approvals.organizational'),
    policy: t('approvals.policy'),
  }
}

function getStatusLabels(t: TFunction): Record<ApprovalStatus, string> {
  return {
    pending: t('approvals.pending'),
    approved: t('approvals.approved'),
    rejected: t('approvals.rejected'),
    escalated: t('approvals.escalated'),
  }
}

const statusTone: Record<ApprovalStatus, string> = {
  pending: 'bg-amber-500/10 text-amber-600',
  approved: 'bg-emerald-500/10 text-emerald-600',
  rejected: 'bg-red-500/10 text-red-600',
  escalated: 'bg-orange-500/10 text-orange-600',
}

export default function CompanyApprovalsPage() {
  const { t } = useTranslation()
  const activeOrgId = useOrgStore((s) => s.activeOrgId)
  const org = useOrgStore((s) => s.activeOrg())
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<ApprovalStatus | 'all'>('all')
  const [categoryFilter, setCategoryFilter] = useState<ApprovalCategory>('all')

  const categoryLabels = useMemo(() => getCategoryLabels(t), [t])
  const statusLabels = useMemo(() => getStatusLabels(t), [t])

  const filtered = useMemo(
    () =>
      DEMO_APPROVALS.filter((item) => {
        if (statusFilter !== 'all' && item.status !== statusFilter) return false
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false

        const query = search.trim().toLowerCase()
        if (!query) return true

        return (
          item.title.toLowerCase().includes(query) ||
          item.requestedBy.toLowerCase().includes(query) ||
          item.description.toLowerCase().includes(query)
        )
      }),
    [categoryFilter, search, statusFilter],
  )

  const columns = useMemo<ColumnDef<ApprovalItem>[]>(
    () => [
      {
        accessorKey: 'title',
        header: t('approvals.approvalItem'),
        cell: ({ row }) => (
          <div className="space-y-1">
            <p className="font-medium text-foreground">{row.original.title}</p>
            <p className="line-clamp-2 text-xs text-muted-foreground">{row.original.description}</p>
          </div>
        ),
      },
      {
        id: 'owner',
        header: t('approvals.requestedBy'),
        cell: ({ row }) => (
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm text-foreground">
              <User className="h-3.5 w-3.5 text-muted-foreground" />
              {row.original.requestedBy}
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Calendar className="h-3.5 w-3.5" />
              {new Date(row.original.requestedAt).toLocaleString()}
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'category',
        header: t('approvals.category'),
        cell: ({ row }) => (
          <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
            {categoryLabels[row.original.category]}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: t('approvals.status'),
        cell: ({ row }) => (
          <span className={`inline-flex rounded-md px-2 py-1 text-xs font-medium ${statusTone[row.original.status]}`}>
            {statusLabels[row.original.status]}
          </span>
        ),
      },
    ],
    [t, categoryLabels, statusLabels],
  )

  if (!activeOrgId) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Building2 className="mb-4 h-12 w-12 text-muted-foreground/20" />
        <h2 className="mb-2 text-lg font-semibold text-foreground">{t('company.noOrgSelected')}</h2>
      </div>
    )
  }

  const pending = DEMO_APPROVALS.filter((item) => item.status === 'pending').length
  const approved = DEMO_APPROVALS.filter((item) => item.status === 'approved').length
  const rejected = DEMO_APPROVALS.filter((item) => item.status === 'rejected').length
  const escalated = DEMO_APPROVALS.filter((item) => item.status === 'escalated').length

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.approvals')}
        description={t('approvals.description')}
        eyebrow={t('approvals.eyebrow')}
        breadcrumbs={[
          { label: org?.orgName ?? t('shell.company'), to: '/company' },
          { label: t('nav.approvals') },
        ]}
        badge={
          <span className="inline-flex items-center rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-muted-foreground">
            {t('approvals.pendingCount', { count: pending })}
          </span>
        }
        actions={
          <Button variant="outline">
            <MessageSquare className="mr-1.5 h-4 w-4" />
            {t('approvals.approvalPolicy')}
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Clock} label={t('approvals.pending')} value={pending} />
        <StatCard icon={CheckCircle2} label={t('approvals.approved')} value={approved} />
        <StatCard icon={XCircle} label={t('approvals.rejected')} value={rejected} />
        <StatCard icon={AlertTriangle} label={t('approvals.escalated')} value={escalated} />
      </div>

      <div className="flex flex-wrap gap-2">
        <FilterChip active={categoryFilter === 'all'} onClick={() => setCategoryFilter('all')}>{t('approvals.all')}</FilterChip>
        {(Object.entries(categoryLabels) as [ApprovalCategory, string][])
          .filter(([key]) => key !== 'all')
          .map(([key, label]) => (
            <FilterChip key={key} active={categoryFilter === key} onClick={() => setCategoryFilter(key)}>
              {label}
            </FilterChip>
          ))}
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        {DEMO_APPROVALS.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title={t('approvals.emptyTitle')}
            description={t('approvals.emptyDescription')}
          />
        ) : (
          <DataTable
            columns={columns}
            data={filtered}
            searchable
            globalFilter={search}
            onGlobalFilterChange={setSearch}
            searchPlaceholder={t('approvals.searchPlaceholder')}
            emptyIcon={ClipboardCheck}
            emptyTitle={t('approvals.noMatch')}
            emptyDescription={t('approvals.noMatchDesc')}
          />
        )}
      </div>
    </div>
  )
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={[
        'rounded-lg px-3 py-2 text-xs font-medium transition-colors',
        active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground',
      ].join(' ')}
    >
      {children}
    </button>
  )
}
