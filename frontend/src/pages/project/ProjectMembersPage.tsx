import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { Users, Shield, UserPlus } from 'lucide-react'
import { useOrgStore } from '@/stores/orgStore'
import { useTeams } from '@/hooks/useTeams'
import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'
import { DataTable, type ColumnDef } from '@/components/shared/DataTable'
import { Button } from '@/components/ui/button'

export default function ProjectMembersPage() {
  const { t } = useTranslation()
  const { projectId } = useParams()
  const activeOrgId = useOrgStore((s) => s.activeOrgId)
  const org = useOrgStore((s) => s.activeOrg())
  const { data: teams, isLoading } = useTeams(activeOrgId ?? '')
  const [search, setSearch] = useState('')

  const rows = useMemo(
    () =>
      (teams ?? [])
        .filter((team: any) => team.project_id === projectId)
        .flatMap((team: any) =>
          (team.members ?? []).map((member: any) => ({
            id: `${team.id}:${member.user_id}`,
            teamName: team.name,
            userId: member.user_id,
            role: member.role,
          })),
        ),
    [projectId, teams],
  )

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return rows
    return rows.filter((row) => row.userId.toLowerCase().includes(query) || row.teamName.toLowerCase().includes(query))
  }, [rows, search])

  const columns = useMemo<ColumnDef<(typeof rows)[number]>[]>(
    () => [
      {
        accessorKey: 'userId',
        header: 'Member',
        cell: ({ row }) => (
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
              U
            </div>
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">{row.original.userId}</p>
              <p className="truncate text-xs text-muted-foreground">{row.original.teamName}</p>
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'teamName',
        header: 'Team',
      },
      {
        id: 'role',
        header: 'Role',
        cell: ({ row }) =>
          row.original.role ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-2 py-1 text-xs font-medium text-violet-600">
              <Shield className="h-3 w-3" />
              {row.original.role}
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">Member</span>
          ),
      },
    ],
    [],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('project.members', 'Members')}
        description="Project staffing across linked teams and assigned contributors."
        eyebrow="Project workspace"
        breadcrumbs={[
          { label: org?.orgName ?? t('shell.company'), to: '/company' },
          { label: t('shell.department'), to: '/department' },
          { label: t('project.members', 'Members') },
        ]}
        actions={
          <Button>
            <UserPlus className="mr-1.5 h-4 w-4" />
            {t('project.addMember', 'Add member')}
          </Button>
        }
      />

      {rows.length === 0 && !isLoading ? (
        <EmptyState
          icon={Users}
          title={t('project.noMembers', 'Нет участников')}
          description={t('project.noMembersDesc', 'Добавьте участников в проект для начала совместной работы')}
        />
      ) : (
        <div className="rounded-xl border border-border bg-card p-4">
          <DataTable
            columns={columns}
            data={filteredRows}
            loading={isLoading}
            searchable
            globalFilter={search}
            onGlobalFilterChange={setSearch}
            searchPlaceholder="Search members and teams..."
          />
        </div>
      )}
    </div>
  )
}
