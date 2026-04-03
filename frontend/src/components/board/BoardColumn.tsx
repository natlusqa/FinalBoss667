import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useTranslation } from 'react-i18next'
import { MoreHorizontal, Plus } from 'lucide-react'
import type { TaskColumn, BoardTask } from '@/types'
import { BoardTaskCard } from './BoardTaskCard'
import { cn } from '@/lib/utils'

interface Props {
  column: TaskColumn
  tasks: BoardTask[]
  assigneeMap?: Record<string, string>
  onTaskClick?: (task: BoardTask) => void
  onAddTask?: (columnId: string) => void
}

export function BoardColumn({ column, tasks, assigneeMap, onTaskClick, onAddTask }: Props) {
  const { t } = useTranslation()
  const { setNodeRef, isOver } = useDroppable({ id: column.id })

  return (
    <div className="flex w-80 shrink-0 flex-col rounded-2xl border border-border bg-card">
      <div
        className="h-1 rounded-t-2xl"
        style={{ backgroundColor: column.color || 'var(--color-border)' }}
      />
      <div className="flex items-center justify-between px-3 py-3">
        <div className="flex items-center gap-2">
          {column.color && (
            <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: column.color }} />
          )}
          <span className="text-sm font-medium text-foreground">{column.name}</span>
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
            {tasks.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {onAddTask && (
            <button
              onClick={() => onAddTask(column.id)}
              className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <Plus className="h-4 w-4" />
            </button>
          )}
          <button className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={setNodeRef}
        className={cn(
          'flex-1 space-y-2 p-2.5 min-h-[120px] transition-colors',
          isOver && 'bg-primary/5',
        )}
      >
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <BoardTaskCard
              key={task.id}
              task={task}
              assigneeName={task.assignee_id ? assigneeMap?.[task.assignee_id] : undefined}
              onClick={() => onTaskClick?.(task)}
            />
          ))}
        </SortableContext>
        {tasks.length === 0 && (
          <div className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
            <p>{t('board.emptyColumn', 'Перетащите задачу сюда или создайте новую')}</p>
            {onAddTask && (
              <button
                onClick={() => onAddTask(column.id)}
                className="mt-2 inline-flex items-center gap-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
              >
                <Plus className="h-3.5 w-3.5" />
                {t('board.createTask', 'Создать')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
