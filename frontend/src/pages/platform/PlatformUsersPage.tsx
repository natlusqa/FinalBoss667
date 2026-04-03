import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Building2, Loader2, Mail, Shield, Users } from 'lucide-react'
import { useOrgStore } from '@/stores/orgStore'
import { useUsers, useUpdateUserRole } from '@/hooks/useAdmin'
import { useAuthStore } from '@/stores/authStore'
import { ROLE_LABELS, type OrgRole, type User } from '@/types'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable, type ColumnDef } from '@/components/shared/DataTable'
import { UserAvatar } from '@/components/shared/UserAvatar'
import { toast } from 'sonner'

const ROLE_COLORS: Partial<Record<OrgRole, string>> = {
  super_ceo: 'bg-red-500/10 text-red-600',
  ceo: 'bg-red-500/10 text-red-600',
  superadmin: 'bg-blue-500/10 text-blue-600',
  hr: 'bg-emerald-500/10 text-emerald-600',
  recruiter: 'bg-indigo-500/10 text-indigo-600',
  hiring_manager: 'bg-orange-500/10 text-orange-600',
  accountant: 'bg-sky-500/10 text-sky-600',
  sysadmin: 'bg-blue-500/10 text-blue-600',
  team_lead: 'bg-amber-500/10 text-amber-600',
  project_manager: 'bg-amber-500/10 text-amber-600',
  developer: 'bg-violet-500/10 text-violet-600',
  founder: 'bg-amber-500/10 text-amber-600',
  member: 'bg-gray-500/10 text-gray-600',
}

// Super CEO can assign these roles (not system_admin or super_ceo)
const SUPER_CEO_ASSIGNABLE_ROLES: OrgRole[] = [
  'ceo', 'superadmin', 'hr', 'recruiter', 'hiring_manager', 'accountant', 'project_manager', 'developer',
  'team_lead', 'founder', 'member',
]

// Super Admin can assign these roles
const SUPER_ADMIN_ASSIGNABLE_ROLES: OrgRole[] = [
  'sysadmin', 'hr', 'recruiter', 'hiring_manager', 'accountant', 'project_manager', 'developer',
  'team_lead', 'member',
]

function countByRole(users: User[]) {
  return users.reduce<Record<string, number>>((acc, user) => {
    const role = user.org_role || 'member'
    acc[role] = (acc[role] || 0) + 1
    return acc
  }, {})
}

export default function PlatformUsersPage() {
  const { t } = useTranslation()
  const activeOrgId = useOrgStore((s) => s.activeOrgId)
  const activeRole = useOrgStore((s) => s.activeOrgRole())
  const currentUserId = useAuthStore((s) => s.userId)
  const isSuperAdmin = useAuthStore((s) => s.isSuperAdmin)
  const { data: users = [], isLoading } = useUsers(activeOrgId ?? '')
  const updateUserRole = useUpdateUserRole(activeOrgId ?? '')
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<string>('all')
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null)

  const roleCounts = useMemo(() => countByRole(users), [users])

  const isSuperCeo = activeRole === 'super_ceo'
  const assignableRoles = isSuperCeo ? SUPER_CEO_ASSIGNABLE_ROLES : SUPER_ADMIN_ASSIGNABLE_ROLES
  const canManage = isSuperCeo || (activeRole === 'superadmin') || isSuperAdmin

  const filteredUsers = useMemo(
    () =>
      users.filter((user) => {
        const matchesRole = roleFilter === 'all' || user.org_role === roleFilter
        const query = search.trim().toLowerCase()
        const matchesSearch =
          !query ||
          user.full_name?.toLowerCase().includes(query) ||
          user.email?.toLowerCase().includes(query) ||
          user.position?.toLowerCase().includes(query)

        return matchesRole && matchesSearch
      }),
    [roleFilter, search, users],
  )

  const columns = useMemo<ColumnDef<User>[]>(
    () => [
      {
        id: 'person',
        header: t('platformUsers.user', 'Пользователь'),
        cell: ({ row }) => (
          <div className="flex items-center gap-3">
            <UserAvatar
              name={row.original.full_name}
              src={row.original.avatar_url}
              size="md"
              status="offline"
            />
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">{row.original.full_name}</p>
              <p className="truncate text-xs text-muted-foreground">{row.original.position || t('companyPeople.noTitle', 'Должность не указана')}</p>
            </div>
          </div>
        ),
      },
      {
        id: 'contact',
        header: t('platformUsers.contact', 'Контакт'),
        cell: ({ row }) => (
          <div className="flex items-center gap-2 text-sm text-foreground">
            <Mail className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="truncate">{row.original.email}</span>
          </div>
        ),
      },
      {
        id: 'role',
        header: t('platformUsers.role', 'Роль'),
        cell: ({ row }) => {
          const role = (row.original.org_role || 'member') as OrgRole
          const colorClass = ROLE_COLORS[role] || ROLE_COLORS.member!
          return (
            <span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${colorClass}`}>
              <Shield className="h-3 w-3" />
              {ROLE_LABELS[role] || role}
            </span>
          )
        },
      },
      {
        id: 'roleActions',
        header: t('platformUsers.assignRole', 'Назначить роль'),
        cell: ({ row }) => {
          const user = row.original
          const currentRole = (user.org_role || 'member') as OrgRole
          const isSelf = user.id === currentUserId
          const isBusy = updatingUserId === user.id

          if (!canManage) {
            return <span className="text-xs text-muted-foreground">{t('companyPeople.viewOnly', 'Только просмотр')}</span>
          }

          if (isSelf) {
            return <span className="text-xs text-muted-foreground">{t('companyPeople.ownRoleLocked', 'Свою роль менять нельзя')}</span>
          }

          // Cannot change super_ceo role
          if (currentRole === 'super_ceo') {
            return <span className="text-xs text-muted-foreground">Super CEO</span>
          }

          return (
            <div className="flex items-center gap-2">
              <select
                value={currentRole}
                disabled={isBusy}
                onChange={async (event) => {
                  const nextRole = event.target.value as OrgRole
                  if (!activeOrgId || nextRole === currentRole) return

                  setUpdatingUserId(user.id)
                  try {
                    await updateUserRole.mutateAsync({ userId: user.id, role: nextRole })
                    toast.success(t('companyPeople.roleUpdated', { name: user.full_name, role: ROLE_LABELS[nextRole] }))
                  } catch (error) {
                    const message = error instanceof Error ? error.message : t('companyPeople.roleUpdateError', 'Не удалось обновить роль')
                    toast.error(message)
                  } finally {
                    setUpdatingUserId(null)
                  }
                }}
                className="h-9 min-w-[170px] rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:border-ring focus:outline-none disabled:opacity-60"
              >
                {assignableRoles.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
              {isBusy && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
            </div>
          )
        },
      },
    ],
    [activeOrgId, canManage, currentUserId, t, updateUserRole, updatingUserId, assignableRoles],
  )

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
        title={t('nav.platformUsers', 'Пользователи')}
        description={t('platformUsers.description', 'Все зарегистрированные пользователи платформы. Назначайте роли для управления доступом.')}
        eyebrow={t('platformUsers.eyebrow', 'Управление пользователями')}
        badge={
          <span className="inline-flex items-center rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-muted-foreground">
            {users.length} {t('platformUsers.total', 'пользователей')}
          </span>
        }
      />

      {isSuperCeo && (
        <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          {t('platformUsers.superCeoHint', 'Режим Super CEO: вы можете назначать роли пользователям. Роли CEO, Super Admin, HR, Team Lead и другие доступны для назначения.')}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <RoleChip active={roleFilter === 'all'} onClick={() => setRoleFilter('all')}>
          {t('companyPeople.all', 'Все')} ({users.length})
        </RoleChip>
        {Object.entries(roleCounts).map(([role, count]) => (
          <RoleChip key={role} active={roleFilter === role} onClick={() => setRoleFilter(role)}>
            {(ROLE_LABELS[role as OrgRole] || role)} ({count})
          </RoleChip>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <DataTable
          columns={columns}
          data={filteredUsers}
          loading={isLoading}
          searchable
          globalFilter={search}
          onGlobalFilterChange={setSearch}
          searchPlaceholder={t('platformUsers.searchPlaceholder', 'Поиск по пользователям, ролям и email...')}
          emptyIcon={Users}
          emptyTitle={t('platformUsers.emptyTitle', 'Нет пользователей')}
          emptyDescription={t('platformUsers.emptyDescription', 'Измените фильтры для поиска пользователей.')}
        />
      </div>
    </div>
  )
}

function RoleChip({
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
