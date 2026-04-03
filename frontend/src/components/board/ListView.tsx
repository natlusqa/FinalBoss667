import { useTranslation } from 'react-i18next'
import type { BoardTask, User } from '@/types'
import { DataTable, type ColumnDef } from '@/components/shared/DataTable'
import { useMemo } from 'react'

const PRIORITY_COLORS: Record<string, string> = {
  critical: 'text-red-600',
  high: 'text-orange-600',
  medium: 'text-yellow-600',
  low: 'text-blue-600',
}

interface Props {
  tasks: BoardTask[]
  users?: User[]
  onTaskClick?: (task: BoardTask) => void
}

export function ListView({ tasks, users = [], onTaskClick }: Props) {
  const { t } = useTranslation()
  const assigneeMap = useMemo(
    () => Object.fromEntries(users.map((user) => [user.id, user.full_name || user.email])),
    [users],
  )

  const columns = useMemo<ColumnDef<BoardTask>[]>(
    () => [
      {
        accessorKey: 'title',
        header: t('board.title'),
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <p className="font-medium text-foreground">{row.original.title}</p>
            <p className="text-xs text-muted-foreground">{row.original.description || 'Без описания'}</p>
          </div>
        ),
      },
      {
        accessorKey: 'status',
        header: t('board.status'),
        cell: ({ row }) => (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{row.original.status}</span>
        ),
      },
      {
        accessorKey: 'priority',
        header: t('board.priority'),
        cell: ({ row }) =>
          row.original.priority ? (
            <span className={`text-xs font-medium ${PRIORITY_COLORS[row.original.priority] ?? ''}`}>
              {row.original.priority}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          ),
      },
      {
        id: 'assignee',
        header: t('board.assignee', 'Исполнитель'),
        cell: ({ row }) => (
          <span className="text-sm text-foreground">
            {row.original.assignee_id ? assigneeMap[row.original.assignee_id] || row.original.assignee_id.slice(0, 8) : 'Не назначен'}
          </span>
        ),
      },
      {
        accessorKey: 'due_date',
        header: t('board.dueDate'),
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.due_date?.slice(0, 10) ?? '—'}</span>
        ),
      },
    ],
    [assigneeMap, t],
  )

  return (
    <DataTable
      columns={columns}
      data={tasks}
      emptyTitle={t('board.noTasks')}
      onRowClick={onTaskClick}
    />
  )
}
