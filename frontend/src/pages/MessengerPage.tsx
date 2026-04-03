import { Hash, MessageCircle, Paperclip, Search, Send, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/components/shared/PageHeader'

export default function MessengerPage() {
  const { t } = useTranslation()

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('messenger.title')}
        description={t('messenger.description')}
        eyebrow={t('messenger.eyebrow')}
      />

      <div className="grid min-h-[620px] gap-4 xl:grid-cols-[280px_minmax(0,1fr)_320px]">
        <aside className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-sm text-muted-foreground">
            <Search className="h-4 w-4" />
            {t('messenger.searchChats')}
          </div>
          <div className="space-y-2">
            <button className="flex w-full items-center gap-3 rounded-xl bg-primary/10 px-3 py-3 text-left text-sm font-medium text-primary">
              <Hash className="h-4 w-4" />
              {t('messenger.general')}
            </button>
            <button className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
              <Hash className="h-4 w-4" />
              {t('messenger.productUpdates')}
            </button>
            <button className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
              <Users className="h-4 w-4" />
              {t('messenger.directMessages')}
            </button>
          </div>
        </aside>

        <section className="flex min-h-[620px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <div className="border-b border-border px-5 py-4">
            <p className="text-sm font-semibold text-foreground"># general</p>
            <p className="text-xs text-muted-foreground">Главный рабочий канал компании</p>
          </div>

          <div className="flex flex-1 items-center justify-center p-8 text-center">
            <div>
              <MessageCircle className="mx-auto h-12 w-12 text-muted-foreground/40" />
              <h2 className="mt-4 text-lg font-semibold text-foreground">Messaging workspace is being finalized</h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Базовый shell уже готов. Следующим слоем сюда лягут каналы, треды, файлы, mentions и ссылки на задачи.
              </p>
            </div>
          </div>

          <div className="border-t border-border p-3">
            <div className="flex gap-2">
              <button className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                <Paperclip className="h-4 w-4" />
              </button>
              <input
                type="text"
                placeholder="Напишите сообщение..."
                className="h-10 flex-1 rounded-lg border border-border bg-background px-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
              />
              <button className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-white transition-colors hover:bg-primary/90">
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        <aside className="rounded-2xl border border-border bg-card p-5">
          <h3 className="text-sm font-semibold text-foreground">Context panel</h3>
          <div className="mt-4 space-y-4 text-sm text-muted-foreground">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-text-tertiary">Participants</p>
              <p className="mt-2">Список участников, роли и read state появятся здесь.</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-text-tertiary">Linked work</p>
              <p className="mt-2">Задачи, документы и project context будут связаны с перепиской в этом же shell.</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
