import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { AlertCircle, Calendar, CheckSquare, MessageSquare, Paperclip, Plus, Save, Send, Square, Trash2, Upload, User as UserIcon } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import type { BoardTask, User } from '@/types'
import {
  useComments,
  useCreateComment,
  useChecklist,
  useToggleChecklistItem,
  useCreateChecklistItem,
  useDeleteChecklistItem,
  useAttachments,
  useUploadAttachment,
  useDeleteAttachment,
  useUpdateProjectTask,
} from '@/hooks/useBoard'
import { FormField } from '@/components/shared/FormField'
import { cn } from '@/lib/utils'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  task: BoardTask | null
  orgId: string
  projectId: string
  users?: User[]
}

export function TaskDetailModal({ open, onOpenChange, task, orgId, projectId, users = [] }: Props) {
  if (!task) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{task.title}</DialogTitle>
          <DialogDescription>
            Review task context, update delivery details, manage checklist, comments, and attachments in one workspace.
          </DialogDescription>
        </DialogHeader>

        <TaskDetailContent task={task} orgId={orgId} projectId={projectId} users={users} />
      </DialogContent>
    </Dialog>
  )
}

function TaskDetailContent({ task, orgId, projectId, users }: { task: BoardTask; orgId: string; projectId: string; users: User[] }) {
  const { t } = useTranslation()
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Edit state
  const [editTitle, setEditTitle] = useState(task.title)
  const [editDesc, setEditDesc] = useState(task.description ?? '')
  const [editPriority, setEditPriority] = useState(task.priority ?? '')
  const [editDueDate, setEditDueDate] = useState(task.due_date ?? '')
  const [editAssigneeId, setEditAssigneeId] = useState(task.assignee_id ?? '')
  const [editStatus, setEditStatus] = useState(task.status ?? 'todo')
  const updateTask = useUpdateProjectTask(orgId, projectId)

  // Comments
  const { data: comments = [] } = useComments(orgId, task.id)
  const createComment = useCreateComment(orgId, task.id)
  const [commentText, setCommentText] = useState('')

  // Checklist
  const { data: checklist = [] } = useChecklist(orgId, task.id)
  const toggleItem = useToggleChecklistItem(orgId, task.id)
  const addItem = useCreateChecklistItem(orgId, task.id)
  const deleteItem = useDeleteChecklistItem(orgId, task.id)
  const [newItemText, setNewItemText] = useState('')

  // Attachments
  const { data: attachments = [] } = useAttachments(orgId, task.id)
  const uploadAtt = useUploadAttachment(orgId, task.id)
  const deleteAtt = useDeleteAttachment(orgId, task.id)
  const hasUnsavedChanges = useMemo(
    () =>
      editTitle !== task.title ||
      editDesc !== (task.description ?? '') ||
      editPriority !== (task.priority ?? '') ||
      editDueDate !== (task.due_date ?? '') ||
      editAssigneeId !== (task.assignee_id ?? '') ||
      editStatus !== task.status,
    [editAssigneeId, editDesc, editDueDate, editPriority, editStatus, editTitle, task.assignee_id, task.description, task.due_date, task.priority, task.status, task.title],
  )
  const isOverdue = !!task.due_date && new Date(task.due_date).getTime() < Date.now() && task.status !== 'done'

  function handleSave() {
    updateTask.mutate({
      taskId: task.id,
      title: editTitle,
      description: editDesc || undefined,
      priority: editPriority || undefined,
      due_date: editDueDate || undefined,
      assignee_id: editAssigneeId || undefined,
      status: editStatus || undefined,
    }, {
      onSuccess: () => toast.success(t('common.save') + ' OK'),
    })
  }

  function handleAddComment() {
    if (!commentText.trim()) return
    createComment.mutate(commentText.trim(), {
      onSuccess: () => setCommentText(''),
    })
  }

  function handleAddChecklistItem() {
    if (!newItemText.trim()) return
    addItem.mutate(newItemText.trim(), {
      onSuccess: () => setNewItemText(''),
    })
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    uploadAtt.mutate(file)
    e.target.value = ''
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 rounded-xl border border-border bg-card p-4 md:grid-cols-4">
        <MetaPill icon={AlertCircle} label={t('board.status', 'Статус')} value={task.status} />
        <MetaPill icon={Calendar} label={t('board.dueDate', 'Срок')} value={task.due_date?.slice(0, 10) ?? t('board.noDueDate', 'Без срока')} tone={isOverdue ? 'danger' : 'neutral'} />
        <MetaPill icon={UserIcon} label={t('board.assignee', 'Исполнитель')} value={task.assignee_id ? users.find((user) => user.id === task.assignee_id)?.full_name || task.assignee_id.slice(0, 8) : t('board.unassignedLabel', 'Не назначен')} />
        <MetaPill icon={CheckSquare} label={t('board.checklist', 'Чеклист')} value={`${checklist.length} ${t('board.items', 'пунктов')}`} />
      </div>

      <Tabs defaultValue="details">
      <TabsList variant="line">
        <TabsTrigger value="details">{t('board.details')}</TabsTrigger>
        <TabsTrigger value="checklist">
          <CheckSquare className="h-3.5 w-3.5 mr-1" />
          {checklist.length}
        </TabsTrigger>
        <TabsTrigger value="comments">
          <MessageSquare className="h-3.5 w-3.5 mr-1" />
          {comments.length}
        </TabsTrigger>
        <TabsTrigger value="attachments">
          <Paperclip className="h-3.5 w-3.5 mr-1" />
          {attachments.length}
        </TabsTrigger>
      </TabsList>

      {/* Details */}
      <TabsContent value="details">
        <div className="grid gap-6 pt-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="space-y-4 rounded-xl border border-border bg-card p-4">
            <FormField label={t('board.title')} required>
              <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
            </FormField>
            <FormField label={t('board.description')} hint="Keep this concise so it reads well on task cards and in the table view.">
              <Textarea value={editDesc} onChange={(e) => setEditDesc(e.target.value)} rows={5} />
            </FormField>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label={t('board.status', 'Статус')}>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="h-8 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-ring"
                >
                  <option value="todo">{t('board.statusTodo', 'К выполнению')}</option>
                  <option value="in_progress">{t('board.statusInProgress', 'В работе')}</option>
                  <option value="done">{t('board.statusDone', 'Готово')}</option>
                </select>
              </FormField>
              <FormField label={t('board.priority')}>
                <select
                  value={editPriority}
                  onChange={(e) => setEditPriority(e.target.value)}
                  className="h-8 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-ring"
                >
                  <option value="">—</option>
                  <option value="low">{t('board.priorityLow', 'Низкий')}</option>
                  <option value="medium">{t('board.priorityMedium', 'Средний')}</option>
                  <option value="high">{t('board.priorityHigh', 'Высокий')}</option>
                  <option value="critical">{t('board.priorityCritical', 'Критический')}</option>
                </select>
              </FormField>
              <FormField label={t('board.assignee', 'Исполнитель')}>
                <select
                  value={editAssigneeId}
                  onChange={(e) => setEditAssigneeId(e.target.value)}
                  className="h-8 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition-colors focus:border-ring"
                >
                  <option value="">{t('board.unassignedLabel', 'Не назначен')}</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.full_name || user.email}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label={t('board.dueDate')}>
                <Input type="date" value={editDueDate} onChange={(e) => setEditDueDate(e.target.value)} />
              </FormField>
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-border bg-card p-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-text-tertiary">Task metadata</p>
              <div className="mt-3 space-y-3 text-sm text-muted-foreground">
                <p>{t('board.status')}: <span className="text-foreground">{editStatus}</span></p>
                <p>{t('board.created')}: <span className="text-foreground">{task.created_at?.slice(0, 10)}</span></p>
                <p>{t('board.storyPoints', 'Story points')}: <span className="text-foreground">{task.story_points ?? '—'}</span></p>
                <p>{t('board.comments', 'Комментарии')}: <span className="text-foreground">{comments.length}</span></p>
                <p>{t('board.attachments', 'Вложения')}: <span className="text-foreground">{attachments.length}</span></p>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              {hasUnsavedChanges ? t('board.unsavedTaskChanges', 'В этой задаче есть несохранённые изменения.') : t('board.allChangesSaved', 'Все изменения по задаче сохранены.')}
            </div>

            <Button onClick={handleSave} disabled={updateTask.isPending || !hasUnsavedChanges} className="w-full">
              <Save className="mr-1.5 h-4 w-4" />
              {updateTask.isPending ? t('common.saving') : t('common.saveChanges')}
            </Button>
          </div>
        </div>
      </TabsContent>

      {/* Checklist */}
      <TabsContent value="checklist">
        <div className="space-y-2 pt-4">
          {checklist.map((item) => (
            <div key={item.id} className="flex items-center gap-2 group">
              <button onClick={() => toggleItem.mutate({ itemId: item.id, is_done: !item.is_done })}>
                {item.is_done
                  ? <CheckSquare className="h-4 w-4 text-primary" />
                  : <Square className="h-4 w-4 text-muted-foreground" />
                }
              </button>
              <span className={`flex-1 text-sm ${item.is_done ? 'line-through text-muted-foreground' : ''}`}>
                {item.text}
              </span>
              <button
                onClick={() => deleteItem.mutate(item.id)}
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          <div className="flex gap-2 pt-2">
            <Input
              value={newItemText}
              onChange={(e) => setNewItemText(e.target.value)}
              placeholder={t('board.addChecklistItem')}
              onKeyDown={(e) => e.key === 'Enter' && handleAddChecklistItem()}
              className="flex-1"
            />
            <Button size="sm" variant="outline" onClick={handleAddChecklistItem}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </TabsContent>

      {/* Comments */}
      <TabsContent value="comments">
        <div className="space-y-3 pt-4">
          {comments.map((c) => (
            <div key={c.id} className="rounded-lg border border-border p-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                <span className="font-medium text-foreground">{c.user_id.slice(0, 8)}</span>
                <span>{new Date(c.created_at).toLocaleString()}</span>
              </div>
              <p className="text-sm">{c.text}</p>
            </div>
          ))}
          <div className="flex gap-2">
            <Input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={t('board.addComment')}
              onKeyDown={(e) => e.key === 'Enter' && handleAddComment()}
              className="flex-1"
            />
            <Button size="sm" onClick={handleAddComment} disabled={createComment.isPending}>
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </TabsContent>

      {/* Attachments */}
      <TabsContent value="attachments">
        <div className="space-y-2 pt-4">
          {attachments.map((a) => (
            <div key={a.id} className="flex items-center justify-between rounded-lg border border-border p-2">
              <div className="flex items-center gap-2">
                <Paperclip className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{a.filename}</span>
                <span className="text-xs text-muted-foreground">({(a.size_bytes / 1024).toFixed(1)} KB)</span>
              </div>
              <button
                onClick={() => deleteAtt.mutate(a.id)}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileUpload} />
          <Button
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadAtt.isPending}
          >
            <Upload className="h-4 w-4 mr-1" />
            {t('board.uploadAttachment')}
          </Button>
        </div>
      </TabsContent>
      </Tabs>
    </div>
  )
}

function MetaPill({
  icon: Icon,
  label,
  value,
  tone = 'neutral',
}: {
  icon: typeof AlertCircle
  label: string
  value: string
  tone?: 'neutral' | 'danger'
}) {
  return (
    <div
      className={cn(
        'rounded-lg border px-3 py-3',
        tone === 'danger' ? 'border-red-500/20 bg-red-500/[0.04]' : 'border-border bg-muted/20',
      )}
    >
      <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-text-tertiary">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <p className="mt-2 text-sm font-medium text-foreground">{value}</p>
    </div>
  )
}
