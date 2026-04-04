import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Loader2,
  MessageSquare,
  XCircle,
} from 'lucide-react'
import { useOrgStore } from '@/stores/orgStore'
import { useAuthStore } from '@/stores/authStore'
import {
  listApprovals,
  approveApproval,
  rejectApproval,
  type Approval,
} from '@/api/approvals'
import { PageHeader } from '@/components/shared/PageHeader'
import { EmptyState } from '@/components/shared/EmptyState'
import { StatCard } from '@/components/shared/StatCard'
import { ApprovalStatusBadge } from '@/components/shared/ApprovalStatusBadge'
import { ApprovalModal } from '@/components/shared/ApprovalModal'
import { Button } from '@/components/ui/button'

const ACTION_LABELS: Record<string, string> = {
  hire: 'Приём на работу',
  fire: 'Увольнение',
  move_department: 'Перемещение по отделам',
  change_position: 'Смена должности',
  change_role: 'Смена роли',
}

export default function CompanyApprovalsPage() {
  const { t } = useTranslation()
  const { activeOrgId, activeOrg } = useOrgStore()
  const isSuperAdmin = useAuthStore((s) => s.isSuperAdmin)
  const activeRole = useOrgStore((s) => s.activeOrgRole())

  const [approvals, setApprovals] = useState<Approval[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [selectedApproval, setSelectedApproval] = useState<Approval | null>(null)

  const canApprove = activeRole === 'ceo' || activeRole === 'founder' || isSuperAdmin

  const loadApprovals = useCallback(async () => {
    if (!activeOrgId) return
    setLoading(true)
    try {
      const { data } = await listApprovals(activeOrgId)
      setApprovals(data)
    } catch {
      toast.error(t('approval.loadError', 'Не удалось загрузить согласования'))
    } finally {
      setLoading(false)
    }
  }, [activeOrgId, t])

  useEffect(() => {
    void loadApprovals()
  }, [loadApprovals])

  const filteredApprovals = useMemo(
    () => statusFilter === 'all' ? approvals : approvals.filter((a) => a.status === statusFilter),
    [approvals, statusFilter],
  )

  const pendingCount = approvals.filter((a) => a.status === 'pending').length
  const approvedCount = approvals.filter((a) => a.status === 'approved').length
  const rejectedCount = approvals.filter((a) => a.status === 'rejected').length

  async function handleApprove(comment?: string) {
    if (!activeOrgId || !selectedApproval) return
    await approveApproval(activeOrgId, selectedApproval.id, comment)
    toast.success(t('approval.approvedMsg', 'Действие одобрено'))
    await loadApprovals()
  }

  async function handleReject(comment: string) {
    if (!activeOrgId || !selectedApproval) return
    await rejectApproval(activeOrgId, selectedApproval.id, comment)
    toast.success(t('approval.rejectedMsg', 'Действие отклонено'))
    await loadApprovals()
  }

  if (!activeOrgId) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Building2 className="mb-4 h-12 w-12 text-muted-foreground/20" />
        <h2 className="mb-2 text-lg font-semibold text-foreground">{t('company.noOrgSelected')}</h2>
        <p className="text-sm text-muted-foreground">{t('company.selectOrgHint')}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.approvals', 'Согласования')}
        description={t('approvals.description', 'Действия HR и Admin, требующие подтверждения CEO или Основателя.')}
        eyebrow={t('approvals.eyebrow', 'Workflow подтверждений')}
        breadcrumbs={[
          { label: activeOrg()?.orgName ?? t('shell.company'), to: '/company' },
          { label: t('nav.approvals', 'Согласования') },
        ]}
        badge={
          <span className="inline-flex items-center rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-muted-foreground">
            {t('approvals.pendingCount', { count: pendingCount, defaultValue: `${pendingCount} ожидают` })}
          </span>
        }
        actions={
          <Button variant="outline">
            <MessageSquare className="mr-1.5 h-4 w-4" />
            {t('approvals.approvalPolicy', 'Политика согласований')}
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard icon={Clock} label={t('approvals.pending', 'Ожидают')} value={pendingCount} />
        <StatCard icon={CheckCircle2} label={t('approvals.approved', 'Одобрено')} value={approvedCount} />
        <StatCard icon={XCircle} label={t('approvals.rejected', 'Отклонено')} value={rejectedCount} />
      </div>

      <div className="flex flex-wrap gap-2">
        {(['all', 'pending', 'approved', 'rejected'] as const).map((s) => {
          const count = s === 'all' ? approvals.length : s === 'pending' ? pendingCount : s === 'approved' ? approvedCount : rejectedCount
          const label = s === 'all' ? t('companyPeople.all', 'Все') : s === 'pending' ? t('approval.statusPending', 'Ожидает') : s === 'approved' ? t('approval.statusApproved', 'Одобрено') : t('approval.statusRejected', 'Отклонено')
          return (
            <FilterChip key={s} active={statusFilter === s} onClick={() => setStatusFilter(s)}>
              {label} ({count})
            </FilterChip>
          )
        })}
      </div>

      <div className="rounded-2xl border border-border bg-card">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : filteredApprovals.length === 0 ? (
          <div className="py-12">
            <EmptyState
              icon={ClipboardCheck}
              title={t('approvals.emptyTitle', 'Нет согласований')}
              description={t('approvals.emptyDescription', 'Когда HR или Admin отправят запрос на действие, он появится здесь.')}
            />
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredApprovals.map((approval) => (
              <div
                key={approval.id}
                className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-accent/50"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-foreground">
                      {ACTION_LABELS[approval.action_type] || approval.action_type}
                    </p>
                    <ApprovalStatusBadge status={approval.status} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t('approval.approverRoleLabel', 'Утверждает')}: {approval.approver_role === 'ceo' ? 'CEO' : 'Founder'}
                    {' · '}
                    {new Date(approval.created_at).toLocaleDateString()}
                  </p>
                  {approval.comment && (
                    <p className="mt-1 text-xs text-muted-foreground italic">
                      {approval.comment}
                    </p>
                  )}
                </div>

                {canApprove && approval.status === 'pending' && (
                  <button
                    onClick={() => setSelectedApproval(approval)}
                    className="shrink-0 rounded-lg border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 transition-colors"
                  >
                    {t('approval.review', 'Рассмотреть')}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedApproval && (
        <ApprovalModal
          open={!!selectedApproval}
          onClose={() => setSelectedApproval(null)}
          title={t('approval.reviewTitle', 'Рассмотрение заявки')}
          description={t('approval.reviewDesc', 'Одобрите или отклоните запрос сотрудника.')}
          actionType={ACTION_LABELS[selectedApproval.action_type] || selectedApproval.action_type}
          onApprove={handleApprove}
          onReject={handleReject}
        />
      )}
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
        'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
        active
          ? 'border-primary bg-primary/10 text-primary'
          : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground',
      ].join(' ')}
    >
      {children}
    </button>
  )
}
