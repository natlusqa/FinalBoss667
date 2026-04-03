import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Calendar, CheckSquare, MessageSquare, Paperclip, User } from 'lucide-react'
import type { BoardTask } from '@/types'
import { cn } from '@/lib/utils'

const PRIORITY_COLORS: Record<string, string> = {
  critical: 'bg-red-500/10 text-red-600 border-red-200',
  high: 'bg-orange-500/10 text-orange-600 border-orange-200',
  medium: 'bg-yellow-500/10 text-yellow-600 border-yellow-200',
  low: 'bg-blue-500/10 text-blue-600 border-blue-200',
}

interface Props {
  task: BoardTask
  assigneeName?: string
  onClick?: () => void
}

export function BoardTaskCard({ task, assigneeName, onClick }: Props) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, data: { type: 'task', task } })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }
  const isOverdue = !!task.due_date && new Date(task.due_date).getTime() < Date.now() && task.status !== 'done'

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={cn(
        'cursor-pointer space-y-3 rounded-xl border bg-card p-3.5 transition-all',
        isOverdue ? 'border-red-500/30 bg-red-500/[0.02]' : 'border-border hover:border-primary/20 hover:bg-accent/20',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="line-clamp-2 text-sm font-medium text-foreground">{task.title}</p>
        {task.story_points ? (
          <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            {task.story_points} pt
          </span>
        ) : null}
      </div>

      {task.description ? (
        <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">
          {task.description}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-1.5">
        {task.priority && (
          <span className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${PRIORITY_COLORS[task.priority] ?? 'bg-muted text-muted-foreground'}`}>
            {task.priority}
          </span>
        )}
        <span className="inline-flex items-center rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
          {task.status}
        </span>
        {isOverdue && (
          <span className="inline-flex items-center rounded-full bg-red-500/10 px-1.5 py-0.5 text-[10px] font-medium text-red-600">
            Просрочено
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary">
            <User className="h-3 w-3" />
          </span>
          <span>{assigneeName || (task.assignee_id ? task.assignee_id.slice(0, 8) : 'Не назначен')}</span>
        </div>

        <div className="flex items-center gap-3 text-xs text-muted-foreground">
        {task.due_date && (
          <span className="flex items-center gap-1">
            <Calendar className="h-3 w-3" />
            {task.due_date.slice(0, 10)}
          </span>
        )}
        {task.checklist_total > 0 && (
          <span className="flex items-center gap-1">
            <CheckSquare className="h-3 w-3" />
            {task.checklist_done}/{task.checklist_total}
          </span>
        )}
        {task.comments_count > 0 && (
          <span className="flex items-center gap-1">
            <MessageSquare className="h-3 w-3" />
            {task.comments_count}
          </span>
        )}
        <span className="flex items-center gap-1">
          <Paperclip className="h-3 w-3" />
          0
        </span>
        </div>
      </div>
    </div>
  )
}
