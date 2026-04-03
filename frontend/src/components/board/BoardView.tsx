import { useCallback, useMemo, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  type DragStartEvent,
  type DragEndEvent,
} from '@dnd-kit/core'
import { useTranslation } from 'react-i18next'
import { Plus, Search, SlidersHorizontal } from 'lucide-react'
import type { TaskColumn, BoardTask, User } from '@/types'
import { BoardColumn } from './BoardColumn'
import { BoardTaskCard } from './BoardTaskCard'
import { cn } from '@/lib/utils'

interface Props {
  columns: TaskColumn[]
  tasks: BoardTask[]
  users?: User[]
  onReorderTask: (taskId: string, columnId: string, position: number) => void
  onTaskClick?: (task: BoardTask) => void
  onAddTask?: (columnId: string) => void
  onAddColumn?: () => void
}

export function BoardView({ columns, tasks, users = [], onReorderTask, onTaskClick, onAddTask, onAddColumn }: Props) {
  const { t } = useTranslation()
  const [activeTask, setActiveTask] = useState<BoardTask | null>(null)
  const [search, setSearch] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [assigneeFilter, setAssigneeFilter] = useState('all')
  const [deadlineFilter, setDeadlineFilter] = useState('all')

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  )

  const assigneeMap = useMemo(
    () => Object.fromEntries(users.map((user) => [user.id, user.full_name || user.email])),
    [users],
  )

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase()
    return tasks.filter((task) => {
      const matchesSearch =
        !query ||
        task.title.toLowerCase().includes(query) ||
        (task.description || '').toLowerCase().includes(query) ||
        (task.assignee_id ? (assigneeMap[task.assignee_id] || '').toLowerCase().includes(query) : false)
      const matchesPriority = priorityFilter === 'all' || task.priority === priorityFilter
      const matchesAssignee = assigneeFilter === 'all' || task.assignee_id === assigneeFilter
      const isOverdue = !!task.due_date && new Date(task.due_date).getTime() < Date.now() && task.status !== 'done'
      const hasDueDate = !!task.due_date
      const matchesDeadline =
        deadlineFilter === 'all' ||
        (deadlineFilter === 'overdue' && isOverdue) ||
        (deadlineFilter === 'scheduled' && hasDueDate) ||
        (deadlineFilter === 'undated' && !hasDueDate)
      return matchesSearch && matchesPriority && matchesAssignee && matchesDeadline
    })
  }, [assigneeFilter, assigneeMap, deadlineFilter, priorityFilter, search, tasks])

  const tasksByColumn = useMemo(() => {
    const map: Record<string, BoardTask[]> = {}
    for (const col of columns) {
      map[col.id] = []
    }
    map['__unassigned'] = []
    for (const task of filteredTasks) {
      const key = task.column_id && map[task.column_id] ? task.column_id : '__unassigned'
      map[key].push(task)
    }
    // Sort within each column by position
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => a.position - b.position)
    }
    return map
  }, [columns, filteredTasks])

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const task = filteredTasks.find((t) => t.id === event.active.id)
    if (task) setActiveTask(task)
  }, [filteredTasks])

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    setActiveTask(null)
    const { active, over } = event
    if (!over) return

    const taskId = active.id as string
    // Determine target column: over could be a column or another task
    let targetColumnId = over.id as string
    let position = 0

    // Check if over is a column
    const isColumn = columns.some((c) => c.id === targetColumnId)
    if (!isColumn) {
      // over is a task, find its column
      const overTask = filteredTasks.find((t) => t.id === targetColumnId)
      if (overTask && overTask.column_id) {
        targetColumnId = overTask.column_id
        position = overTask.position
      }
    } else {
      // Dropped on column directly — put at end
      const colTasks = tasksByColumn[targetColumnId] || []
      position = colTasks.length
    }

    onReorderTask(taskId, targetColumnId, position)
  }, [columns, filteredTasks, tasksByColumn, onReorderTask])

  const unassigned = tasksByColumn['__unassigned'] || []

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('board.searchPlaceholder', 'Искать задачи, описания и исполнителей...')}
              className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm text-foreground outline-none transition-colors focus:border-ring"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm text-muted-foreground">
              <SlidersHorizontal className="h-4 w-4" />
              <span>{t('board.priority', 'Приоритет')}</span>
            </div>
            <select
              value={priorityFilter}
              onChange={(event) => setPriorityFilter(event.target.value)}
              className="h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-ring"
            >
              <option value="all">{t('board.allPriorities', 'Все приоритеты')}</option>
              <option value="critical">{t('board.priorityCritical', 'Критический')}</option>
              <option value="high">{t('board.priorityHigh', 'Высокий')}</option>
              <option value="medium">{t('board.priorityMedium', 'Средний')}</option>
              <option value="low">{t('board.priorityLow', 'Низкий')}</option>
            </select>
            <select
              value={assigneeFilter}
              onChange={(event) => setAssigneeFilter(event.target.value)}
              className="h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-ring"
            >
              <option value="all">{t('board.allAssignees', 'Все исполнители')}</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.full_name || user.email}
                </option>
              ))}
            </select>
            <select
              value={deadlineFilter}
              onChange={(event) => setDeadlineFilter(event.target.value)}
              className="h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-ring"
            >
              <option value="all">{t('board.allDeadlines', 'Все сроки')}</option>
              <option value="overdue">{t('board.overdueOnly', 'Только просроченные')}</option>
              <option value="scheduled">{t('board.withDeadline', 'Со сроком')}</option>
              <option value="undated">{t('board.withoutDeadline', 'Без срока')}</option>
            </select>
          </div>
        </div>

        <div className="text-xs text-muted-foreground">
          {t('board.visibleTasksSummary', {
            count: filteredTasks.length,
            columns: columns.length,
            defaultValue: `${filteredTasks.length} задач в ${columns.length} колонках`,
          })}
        </div>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        {columns.map((col) => (
          <BoardColumn
            key={col.id}
            column={col}
            tasks={tasksByColumn[col.id] || []}
            assigneeMap={assigneeMap}
            onTaskClick={onTaskClick}
            onAddTask={onAddTask}
          />
        ))}

        {unassigned.length > 0 && (
          <BoardColumn
            column={{ id: '__unassigned', org_id: '', project_id: '', name: t('board.unassigned'), position: 999, created_at: '' }}
            tasks={unassigned}
            assigneeMap={assigneeMap}
            onTaskClick={onTaskClick}
          />
        )}

        <DragOverlay>
          {activeTask && <BoardTaskCard task={activeTask} assigneeName={activeTask.assignee_id ? assigneeMap[activeTask.assignee_id] : undefined} />}
        </DragOverlay>
      </DndContext>

      {onAddColumn && (
        <button
          onClick={onAddColumn}
          className={cn(
            'flex h-12 w-80 shrink-0 items-center justify-center gap-2 rounded-2xl border border-dashed border-border text-sm text-muted-foreground transition-colors',
            'hover:border-primary hover:text-primary',
          )}
        >
          <Plus className="h-4 w-4" />
          {t('board.addColumn')}
        </button>
      )}
      </div>
    </div>
  )
}
