import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import {
  Building2,
  Calendar,
  ClipboardList,
  FileText,
  Plus,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react'
import { useOrgStore } from '@/stores/orgStore'
import { useUsers } from '@/hooks/useAdmin'
import {
  useCreateHRDocument,
  useCreateOffboarding,
  useCreateOnboarding,
  useHRDocuments,
  useLeaveRequests,
  useOffboarding,
  useOnboarding,
  useUpdateHRDocument,
  useUpdateLeaveRequest,
  useUpdateOffboarding,
  useUpdateOnboarding,
} from '@/hooks/useHR'
import { EmptyState } from '@/components/shared/EmptyState'
import { LoadingSkeleton } from '@/components/shared/LoadingState'
import { PageHeader } from '@/components/shared/PageHeader'
import { StatCard } from '@/components/shared/StatCard'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { FormField } from '@/components/shared/FormField'
import { Button } from '@/components/ui/button'

type HRTab = 'overview' | 'onboarding' | 'offboarding' | 'documents' | 'leave'

const inputClass = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-ring'
const selectClass = inputClass
const textareaClass = 'min-h-24 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors focus:border-ring'

function resolveTab(pathname: string): HRTab {
  if (pathname.includes('/onboarding')) return 'onboarding'
  if (pathname.includes('/offboarding')) return 'offboarding'
  if (pathname.includes('/documents')) return 'documents'
  if (pathname.includes('/signatures')) return 'documents'
  if (pathname.includes('/leave')) return 'leave'
  return 'overview'
}

export default function HRWorkspacePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { activeOrgId } = useOrgStore()
  const org = useOrgStore((s) => s.activeOrg())
  const { data: users = [], isLoading: usersLoading } = useUsers(activeOrgId ?? '')
  const { data: onboarding = [], isLoading: onboardingLoading } = useOnboarding(activeOrgId)
  const { data: offboarding = [], isLoading: offboardingLoading } = useOffboarding(activeOrgId)
  const { data: leaveRequests = [], isLoading: leaveLoading } = useLeaveRequests(activeOrgId)
  const { data: documents = [], isLoading: documentsLoading } = useHRDocuments(activeOrgId)
  const createOnboarding = useCreateOnboarding(activeOrgId ?? '')
  const updateOnboarding = useUpdateOnboarding(activeOrgId ?? '')
  const createOffboarding = useCreateOffboarding(activeOrgId ?? '')
  const updateOffboarding = useUpdateOffboarding(activeOrgId ?? '')
  const createDocument = useCreateHRDocument(activeOrgId ?? '')
  const updateDocument = useUpdateHRDocument(activeOrgId ?? '')
  const updateLeaveRequest = useUpdateLeaveRequest(activeOrgId ?? '')
  const [activeTab, setActiveTab] = useState<HRTab>(() => resolveTab(location.pathname))
  const [onboardingEmployeeId, setOnboardingEmployeeId] = useState('')
  const [onboardingTitle, setOnboardingTitle] = useState('')
  const [offboardingEmployeeId, setOffboardingEmployeeId] = useState('')
  const [offboardingReason, setOffboardingReason] = useState('')
  const [documentName, setDocumentName] = useState('')
  const [documentType, setDocumentType] = useState('contract')
  const [documentEmployeeId, setDocumentEmployeeId] = useState('')

  useEffect(() => {
    setActiveTab(resolveTab(location.pathname))
  }, [location.pathname])

  const userMap = useMemo(() => new Map(users.map((user) => [user.id, user])), [users])

  if (!activeOrgId) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Building2 className="mb-4 h-12 w-12 text-muted-foreground/20" />
        <h2 className="mb-2 text-lg font-semibold text-foreground">{t('company.noOrgSelected')}</h2>
      </div>
    )
  }

  const tabs: { id: HRTab; label: string; icon: typeof Users }[] = [
    { id: 'overview', label: t('hr.overview', 'Обзор'), icon: ClipboardList },
    { id: 'onboarding', label: t('nav.onboarding'), icon: UserCheck },
    { id: 'offboarding', label: t('nav.offboarding'), icon: UserMinus },
    { id: 'documents', label: t('hr.documents', 'Документы'), icon: FileText },
    { id: 'leave', label: t('nav.leaveAbsence'), icon: Calendar },
  ]

  const goToTab = (tab: HRTab) => {
    setActiveTab(tab)
    const routes: Record<HRTab, string> = {
      overview: '/company/hr',
      onboarding: '/company/hr/onboarding',
      offboarding: '/company/hr/offboarding',
      documents: '/company/documents',
      leave: '/company/hr/leave',
    }
    navigate(routes[tab], { replace: true })
  }

  async function handleCreateOnboarding() {
    if (!onboardingEmployeeId) return toast.error('Выберите сотрудника')
    try {
      await createOnboarding.mutateAsync({
        employee_id: onboardingEmployeeId,
        job_title: onboardingTitle || undefined,
        status: 'in_progress',
        checklist: [
          { label: 'Подготовить договор', done: false },
          { label: 'Выдать доступы', done: false },
          { label: 'Познакомить с политиками', done: false },
        ],
      })
      setOnboardingEmployeeId('')
      setOnboardingTitle('')
      toast.success('Onboarding создан')
    } catch {
      toast.error('Не удалось создать onboarding')
    }
  }

  async function handleCreateOffboarding() {
    if (!offboardingEmployeeId) return toast.error('Выберите сотрудника')
    try {
      await createOffboarding.mutateAsync({
        employee_id: offboardingEmployeeId,
        reason: offboardingReason || undefined,
        status: 'in_progress',
        checklist: [
          { label: 'Закрыть доступы', done: false },
          { label: 'Передать дела', done: false },
          { label: 'Оформить документы', done: false },
        ],
      })
      setOffboardingEmployeeId('')
      setOffboardingReason('')
      toast.success('Offboarding создан')
    } catch {
      toast.error('Не удалось создать offboarding')
    }
  }

  async function handleCreateDocument() {
    if (!documentName.trim()) return toast.error('Укажите название документа')
    try {
      await createDocument.mutateAsync({
        name: documentName.trim(),
        document_type: documentType,
        employee_id: documentEmployeeId || undefined,
        status: 'draft',
      })
      setDocumentName('')
      setDocumentType('contract')
      setDocumentEmployeeId('')
      toast.success('Документ создан')
    } catch {
      toast.error('Не удалось создать документ')
    }
  }

  async function changeOnboardingStatus(processId: string, status: string) {
    try {
      await updateOnboarding.mutateAsync({ processId, body: { status } })
      toast.success('Статус onboarding обновлен')
    } catch {
      toast.error('Не удалось обновить onboarding')
    }
  }

  async function changeOffboardingStatus(processId: string, status: string) {
    try {
      await updateOffboarding.mutateAsync({ processId, body: { status } })
      toast.success('Статус offboarding обновлен')
    } catch {
      toast.error('Не удалось обновить offboarding')
    }
  }

  async function changeDocumentStatus(documentId: string, status: string) {
    try {
      await updateDocument.mutateAsync({ documentId, body: { status } })
      toast.success('Статус документа обновлен')
    } catch {
      toast.error('Не удалось обновить документ')
    }
  }

  async function changeLeaveStatus(requestId: string, status: string) {
    try {
      await updateLeaveRequest.mutateAsync({ requestId, body: { status } })
      toast.success('Статус заявки обновлен')
    } catch {
      toast.error('Не удалось обновить заявку')
    }
  }

  const loading = usersLoading || onboardingLoading || offboardingLoading || leaveLoading || documentsLoading

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.hrWorkspace')}
        description={t('hr.subtitle', 'Кадровый центр компании')}
        eyebrow={t('hr.eyebrow', 'Кадровые операции')}
        breadcrumbs={[
          { label: org?.orgName ?? t('shell.company'), to: '/company' },
          { label: t('nav.hrWorkspace') },
        ]}
      />

      <div className="rounded-2xl border border-border bg-card p-2">
        <div className="flex gap-1 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => goToTab(tab.id)}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              }`}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard icon={Users} label="Сотрудники" value={users.length} />
            <StatCard icon={UserCheck} label="Onboarding" value={onboarding.filter((item) => item.status !== 'completed').length} />
            <StatCard icon={UserMinus} label="Offboarding" value={offboarding.filter((item) => item.status !== 'completed').length} />
            <StatCard icon={FileText} label="Документы на подписи" value={documents.filter((item) => item.status === 'awaiting_signature').length} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Активный onboarding">
              {loading ? <LoadingSkeleton rows={4} /> : onboarding.length === 0 ? <EmptyState title="Нет активных процессов" /> : (
                <SimpleList
                  items={onboarding.slice(0, 5).map((item) => ({
                    id: item.id,
                    title: userMap.get(item.employee_id)?.full_name ?? item.employee_id,
                    subtitle: item.job_title || 'Должность не указана',
                    status: item.status,
                  }))}
                />
              )}
            </Panel>

            <Panel title="Последние документы">
              {loading ? <LoadingSkeleton rows={4} /> : documents.length === 0 ? <EmptyState title="Нет документов" /> : (
                <SimpleList
                  items={documents.slice(0, 5).map((item) => ({
                    id: item.id,
                    title: item.name,
                    subtitle: item.document_type,
                    status: item.status,
                  }))}
                />
              )}
            </Panel>
          </div>
        </div>
      )}

      {activeTab === 'onboarding' && (
        <div className="space-y-6">
          <Panel title="Создать onboarding" description="Оформление нового сотрудника в живом HR-процессе.">
            <div className="grid gap-4 md:grid-cols-3">
              <FormField label="Сотрудник" required>
                <select value={onboardingEmployeeId} onChange={(e) => setOnboardingEmployeeId(e.target.value)} className={selectClass}>
                  <option value="">Выберите сотрудника</option>
                  {users.map((user) => <option key={user.id} value={user.id}>{user.full_name}</option>)}
                </select>
              </FormField>
              <FormField label="Должность">
                <input value={onboardingTitle} onChange={(e) => setOnboardingTitle(e.target.value)} className={inputClass} placeholder="Frontend Engineer" />
              </FormField>
              <div className="flex items-end">
                <Button onClick={() => void handleCreateOnboarding()} disabled={createOnboarding.isPending}>
                  <Plus className="h-4 w-4" />
                  Создать
                </Button>
              </div>
            </div>
          </Panel>
          <ProcessList
            title="Процессы onboarding"
            loading={onboardingLoading}
            emptyTitle="Нет onboarding-процессов"
            items={onboarding}
            userMap={userMap}
            onStatusChange={changeOnboardingStatus}
          />
        </div>
      )}

      {activeTab === 'offboarding' && (
        <div className="space-y-6">
          <Panel title="Создать offboarding" description="Оформление увольнения и контроль закрытия задач.">
            <div className="grid gap-4 md:grid-cols-3">
              <FormField label="Сотрудник" required>
                <select value={offboardingEmployeeId} onChange={(e) => setOffboardingEmployeeId(e.target.value)} className={selectClass}>
                  <option value="">Выберите сотрудника</option>
                  {users.map((user) => <option key={user.id} value={user.id}>{user.full_name}</option>)}
                </select>
              </FormField>
              <FormField label="Причина">
                <input value={offboardingReason} onChange={(e) => setOffboardingReason(e.target.value)} className={inputClass} placeholder="По соглашению сторон" />
              </FormField>
              <div className="flex items-end">
                <Button onClick={() => void handleCreateOffboarding()} disabled={createOffboarding.isPending}>
                  <Plus className="h-4 w-4" />
                  Создать
                </Button>
              </div>
            </div>
          </Panel>
          <ProcessList
            title="Процессы offboarding"
            loading={offboardingLoading}
            emptyTitle="Нет offboarding-процессов"
            items={offboarding}
            userMap={userMap}
            onStatusChange={changeOffboardingStatus}
          />
        </div>
      )}

      {activeTab === 'documents' && (
        <div className="space-y-6">
          <Panel title="Создать документ" description="Кадровые документы, договоры и справки.">
            <div className="grid gap-4 md:grid-cols-4">
              <FormField label="Название" required>
                <input value={documentName} onChange={(e) => setDocumentName(e.target.value)} className={inputClass} placeholder="Трудовой договор №127" />
              </FormField>
              <FormField label="Тип">
                <select value={documentType} onChange={(e) => setDocumentType(e.target.value)} className={selectClass}>
                  <option value="contract">Договор</option>
                  <option value="order">Приказ</option>
                  <option value="agreement">Соглашение</option>
                  <option value="certificate">Справка</option>
                </select>
              </FormField>
              <FormField label="Сотрудник">
                <select value={documentEmployeeId} onChange={(e) => setDocumentEmployeeId(e.target.value)} className={selectClass}>
                  <option value="">Без привязки</option>
                  {users.map((user) => <option key={user.id} value={user.id}>{user.full_name}</option>)}
                </select>
              </FormField>
              <div className="flex items-end">
                <Button onClick={() => void handleCreateDocument()} disabled={createDocument.isPending}>
                  <Plus className="h-4 w-4" />
                  Создать
                </Button>
              </div>
            </div>
          </Panel>

          <Panel title="Документы">
            {documentsLoading ? <LoadingSkeleton rows={5} /> : documents.length === 0 ? <EmptyState title="Нет документов" /> : (
              <div className="space-y-3">
                {documents.map((document) => (
                  <div key={document.id} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 md:flex-row md:items-center md:justify-between">
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">{document.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {document.document_type} {document.employee_id ? `· ${userMap.get(document.employee_id)?.full_name ?? document.employee_id}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge variant={document.status === 'signed' ? 'success' : document.status === 'awaiting_signature' ? 'warning' : 'default'}>
                        {document.status}
                      </StatusBadge>
                      <select value={document.status} onChange={(e) => void changeDocumentStatus(document.id, e.target.value)} className={selectClass}>
                        <option value="draft">draft</option>
                        <option value="awaiting_signature">awaiting_signature</option>
                        <option value="signed">signed</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {activeTab === 'leave' && (
        <Panel title="Заявки на отпуск и отсутствие">
          {leaveLoading ? <LoadingSkeleton rows={5} /> : leaveRequests.length === 0 ? <EmptyState title="Нет заявок на отпуск" /> : (
            <div className="space-y-3">
              {leaveRequests.map((request) => (
                <div key={request.id} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="font-medium text-foreground">{userMap.get(request.employee_id)?.full_name ?? request.employee_id}</p>
                    <p className="text-sm text-muted-foreground">
                      {request.leave_type} · {request.start_date} - {request.end_date} · {request.days_count} дн.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge variant={request.status === 'approved' ? 'success' : request.status === 'rejected' ? 'error' : 'warning'}>
                      {request.status}
                    </StatusBadge>
                    {request.status === 'pending' && (
                      <>
                        <Button size="sm" onClick={() => void changeLeaveStatus(request.id, 'approved')}>Одобрить</Button>
                        <Button size="sm" variant="destructive" onClick={() => void changeLeaveStatus(request.id, 'rejected')}>Отклонить</Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}
    </div>
  )
}

function Panel({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  )
}

function ProcessList({
  title,
  loading,
  emptyTitle,
  items,
  userMap,
  onStatusChange,
}: {
  title: string
  loading: boolean
  emptyTitle: string
  items: Array<{
    id: string
    employee_id: string
    status: string
    checklist: Array<{ label: string; done: boolean }>
    job_title?: string | null
    reason?: string | null
  }>
  userMap: Map<string, { full_name: string }>
  onStatusChange: (processId: string, status: string) => Promise<void>
}) {
  return (
    <Panel title={title}>
      {loading ? <LoadingSkeleton rows={5} /> : items.length === 0 ? <EmptyState title={emptyTitle} /> : (
        <div className="space-y-3">
          {items.map((item) => {
            const completed = item.checklist.filter((step) => step.done).length
            return (
              <div key={item.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="font-medium text-foreground">{userMap.get(item.employee_id)?.full_name ?? item.employee_id}</p>
                    <p className="text-sm text-muted-foreground">{item.job_title || item.reason || 'Без дополнительных деталей'}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge variant={item.status === 'completed' ? 'success' : item.status === 'blocked' ? 'error' : 'warning'}>
                      {item.status}
                    </StatusBadge>
                    <span className="text-xs text-muted-foreground">{completed}/{item.checklist.length} шагов</span>
                    <select value={item.status} onChange={(e) => void onStatusChange(item.id, e.target.value)} className={selectClass}>
                      <option value="draft">draft</option>
                      <option value="in_progress">in_progress</option>
                      <option value="blocked">blocked</option>
                      <option value="completed">completed</option>
                    </select>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Panel>
  )
}

function SimpleList({
  items,
}: {
  items: Array<{ id: string; title: string; subtitle: string; status: string }>
}) {
  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div key={item.id} className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
            <p className="truncate text-xs text-muted-foreground">{item.subtitle}</p>
          </div>
          <StatusBadge variant={item.status === 'completed' ? 'success' : item.status === 'blocked' ? 'error' : 'warning'}>
            {item.status}
          </StatusBadge>
        </div>
      ))}
    </div>
  )
}
