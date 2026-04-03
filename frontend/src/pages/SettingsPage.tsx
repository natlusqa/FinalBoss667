import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import {
  AlertTriangle,
  Bell,
  Building2,
  CheckCircle2,
  ChevronRight,
  Globe,
  LogOut,
  MonitorCog,
  Palette,
  Shield,
  SunMedium,
  UserRound,
  XCircle,
} from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useOrgStore } from '@/stores/orgStore'
import { useUiStore } from '@/stores/uiStore'
import { getConsentStatus, acceptConsent } from '@/api/consent'
import type { ConsentStatus } from '@/types'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { AvatarImage } from '@/components/shared/AvatarImage'

type SettingsSectionId = 'account' | 'appearance' | 'notifications' | 'security' | 'workspace'

export default function SettingsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)
  const fullName = useAuthStore((s) => s.fullName)
  const email = useAuthStore((s) => s.email)
  const avatarUrl = useAuthStore((s) => s.avatarUrl)
  const orgId = useOrgStore((s) => s.activeOrgId)
  const org = useOrgStore((s) => s.activeOrg())
  const clearOrg = useOrgStore((s) => s.clear)
  const isDark = useUiStore((s) => s.theme === 'dark')
  const toggleTheme = useUiStore((s) => s.toggleTheme)

  const [consent, setConsent] = useState<ConsentStatus | null>(null)
  const [consentLoading, setConsentLoading] = useState(false)
  const [activeSection, setActiveSection] = useState<SettingsSectionId>('account')

  useEffect(() => {
    if (!orgId) return
    setConsentLoading(true)
    getConsentStatus(orgId)
      .then((r) => setConsent(r.data))
      .catch(() => toast.error(t('settings.consentLoadError')))
      .finally(() => setConsentLoading(false))
  }, [orgId, t])

  async function handleAcceptConsent() {
    if (!orgId) return
    setConsentLoading(true)
    try {
      await acceptConsent(orgId, 'v1')
      setConsent({ accepted: true })
      toast.success(t('settings.consentAcceptSuccess'))
    } catch {
      toast.error(t('settings.consentAcceptError'))
    } finally {
      setConsentLoading(false)
    }
  }

  function handleLogout() {
    logout()
    clearOrg()
    navigate('/login')
  }

  function jumpToSection(sectionId: SettingsSectionId) {
    setActiveSection(sectionId)
    const element = document.getElementById(sectionId)
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const sections: Array<{
    id: SettingsSectionId
    icon: typeof UserRound
    title: string
    description: string
  }> = [
    {
      id: 'account',
      icon: UserRound,
      title: t('settings.accountTitle', 'Аккаунт'),
      description: t('settings.accountDesc', 'Профиль, организация и язык'),
    },
    {
      id: 'appearance',
      icon: Palette,
      title: t('settings.appearance'),
      description: t('settings.appearanceDesc', 'Тема и визуальный стиль'),
    },
    {
      id: 'notifications',
      icon: Bell,
      title: t('settings.notificationsTitle', 'Уведомления'),
      description: t('settings.notificationsDesc', 'Что и когда получать'),
    },
    {
      id: 'security',
      icon: Shield,
      title: t('settings.security'),
      description: t('settings.securityDesc', 'Доступ и согласие'),
    },
    {
      id: 'workspace',
      icon: MonitorCog,
      title: t('settings.workspaceTitle', 'Рабочее пространство'),
      description: t('settings.workspaceDesc', 'Навигация и поведение'),
    },
  ]

  return (
    <div className="page-enter mx-auto max-w-6xl space-y-6">
      <PageHeader
        title={t('settings.title')}
        description={t('settings.subtitle')}
        eyebrow={t('settings.configuration', 'Конфигурация')}
        breadcrumbs={
          org
            ? [{ label: org.orgName, to: '/company' }, { label: t('settings.title') }]
            : [{ label: t('settings.title') }]
        }
      />

      <section className="relative overflow-hidden rounded-[32px] border border-border bg-card p-6 sm:p-8">
        <div className="absolute inset-x-0 top-0 h-36 bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.18),transparent_34%),radial-gradient(circle_at_top_right,rgba(244,114,182,0.16),transparent_28%),radial-gradient(circle_at_center,rgba(59,130,246,0.14),transparent_30%)]" />
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_320px]">
          <div className="flex items-start gap-4">
            <ProfileAvatar fullName={fullName} avatarUrl={avatarUrl} />
            <div className="min-w-0 space-y-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
                  {t('settings.personalSpace', 'Личное пространство')}
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
                  {fullName || t('settings.profileFallback', 'Ваш профиль')}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {email || t('settings.emailFallback', 'Электронная почта не указана')}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <ProfileChip
                  icon={Building2}
                  label={org?.orgName || t('settings.personalMode', 'Личный режим')}
                />
                <ProfileChip
                  icon={Globe}
                  label={t('settings.localeValue', 'Русский • Казахстан')}
                />
                <ProfileChip
                  icon={isDark ? Palette : SunMedium}
                  label={isDark ? t('sidebar.darkMode') : t('sidebar.lightMode')}
                />
              </div>

              <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
                {t(
                  'settings.heroDescription',
                  'Настройки теперь собраны как живой личный кабинет: быстрее ориентироваться, проще менять ключевые параметры и понятнее видеть, что происходит с аккаунтом и организацией.',
                )}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            <CompactMetric
              title={t('settings.themeCard', 'Тема')}
              value={isDark ? t('sidebar.darkMode') : t('sidebar.lightMode')}
              hint={t('settings.themeHint', 'Меняется мгновенно')}
            />
            <CompactMetric
              title={t('settings.organizationCard', 'Организация')}
              value={org ? org.orgName : t('settings.personalMode', 'Личный режим')}
              hint={org ? t('settings.orgConnected', 'Контекст активен') : t('settings.orgMissing', 'Без workspace')}
            />
            <CompactMetric
              title={t('settings.securityCard', 'Согласие')}
              value={
                !orgId
                  ? t('settings.notAvailable', 'Недоступно')
                  : consent?.accepted
                    ? t('settings.active')
                    : t('settings.pending', 'Ожидает')
              }
              hint={t('settings.securityHint', 'Статус для текущей организации')}
            />
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="xl:sticky xl:top-24 xl:self-start">
          <div className="overflow-hidden rounded-[28px] border border-border bg-card">
            <div className="border-b border-border px-5 py-4">
              <p className="text-sm font-semibold text-foreground">
                {t('settings.menuTitle', 'Настройки аккаунта')}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {t('settings.menuSubtitle', 'Как в хорошем consumer-продукте: быстро и по разделам')}
              </p>
            </div>
            <div className="space-y-1 p-3">
              {sections.map((section) => (
                <SidebarSection
                  key={section.id}
                  icon={section.icon}
                  title={section.title}
                  description={section.description}
                  active={activeSection === section.id}
                  onClick={() => jumpToSection(section.id)}
                />
              ))}
            </div>
          </div>
        </aside>

        <div className="space-y-5">
          <SettingsSection
            id="account"
            icon={UserRound}
            title={t('settings.accountTitle', 'Аккаунт')}
            description={t('settings.accountSectionDesc', 'Основная информация о профиле, организации и регионе.')}
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <PreferenceCard
                eyebrow={t('settings.profileCard', 'Профиль')}
                title={fullName || t('settings.profileFallback', 'Пользователь')}
                description={email || t('settings.emailFallback', 'Почта пока не указана')}
                action={
                  <Button variant="outline" onClick={() => navigate('/profile/settings')}>
                    {t('settings.openProfile', 'Открыть профиль')}
                  </Button>
                }
              />
              <PreferenceCard
                eyebrow={t('settings.workspaceCard', 'Организация')}
                title={org?.orgName || t('settings.personalMode', 'Личный режим')}
                description={
                  org
                    ? t('settings.workspaceConnected', 'Активное рабочее пространство подключено')
                    : t('settings.workspaceNotConnected', 'Организация не выбрана')
                }
                action={
                  <span className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground">
                    {org?.role || t('settings.noRole', 'Без роли')}
                  </span>
                }
              />
              <PreferenceCard
                eyebrow={t('settings.languageCard', 'Язык')}
                title={t('settings.localeValue', 'Русский • Казахстан')}
                description={t('settings.languageDesc', 'Подготовлено для локализации интерфейса и форматов данных')}
                action={<Button variant="outline">{t('settings.defaultOption', 'По умолчанию')}</Button>}
              />
              <PreferenceCard
                eyebrow={t('settings.sessionCard', 'Сессия')}
                title={t('settings.sessionStatus', 'Аккаунт активен')}
                description={t('settings.sessionDesc', 'Текущая сессия сохранена на этом устройстве')}
                action={
                  <button
                    type="button"
                    onClick={() => jumpToSection('security')}
                    className="inline-flex items-center gap-2 text-sm font-medium text-primary transition-opacity hover:opacity-80"
                  >
                    {t('settings.reviewSecurity', 'Проверить безопасность')}
                    <ChevronRight className="h-4 w-4" />
                  </button>
                }
              />
            </div>
          </SettingsSection>

          <SettingsSection
            id="appearance"
            icon={Palette}
            title={t('settings.appearance')}
            description={t('settings.appearanceSectionDesc', 'Визуальный стиль, тема и ощущение интерфейса.')}
          >
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_0.85fr]">
              <div className="rounded-[24px] border border-border bg-background p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {t('settings.currentTheme', 'Текущая тема')}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t(
                        'settings.themeSectionMood',
                        'Светлая и тёмная тема переключаются без перезагрузки, чтобы страница ощущалась как персональный social-style кабинет.',
                      )}
                    </p>
                  </div>
                  <span className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
                    {isDark ? t('sidebar.darkMode') : t('sidebar.lightMode')}
                  </span>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <ThemePreview
                    active={!isDark}
                    title={t('sidebar.lightMode')}
                    description={t('settings.lightThemeDesc', 'Чистый и воздушный сценарий для дневной работы')}
                    onClick={() => isDark && toggleTheme()}
                  />
                  <ThemePreview
                    active={isDark}
                    title={t('sidebar.darkMode')}
                    description={t('settings.darkThemeDesc', 'Контрастный режим для фокуса и вечерних сессий')}
                    onClick={() => !isDark && toggleTheme()}
                  />
                </div>
              </div>

              <div className="grid gap-4">
                <PreferenceCard
                  eyebrow={t('settings.interfaceTone', 'Стиль интерфейса')}
                  title={t('settings.interfaceToneValue', 'Мягкий, карточный, личный')}
                  description={t('settings.interfaceToneDesc', 'Более живой визуальный ритм вместо сухой админской панели')}
                  action={<Button variant="outline">{t('settings.applied', 'Применено')}</Button>}
                />
                <PreferenceCard
                  eyebrow={t('settings.navDensity', 'Плотность навигации')}
                  title={t('settings.standard', 'Стандарт')}
                  description={t('settings.navDensityDesc', 'Комфортная плотность для долгой ежедневной работы')}
                  action={<Button variant="outline">{t('settings.recommended', 'Рекомендуется')}</Button>}
                />
              </div>
            </div>
          </SettingsSection>

          <SettingsSection
            id="notifications"
            icon={Bell}
            title={t('settings.notificationsTitle', 'Уведомления')}
            description={t('settings.notificationsSectionDesc', 'Ключевые сигналы без шума и перегрузки.')}
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <PreferenceCard
                eyebrow={t('settings.workflowsCard', 'Workflow')}
                title={t('settings.approvalAlerts', 'Оповещения о согласованиях')}
                description={t('settings.approvalAlertsDesc', 'Сообщать о новых запросах на согласование и о критичных изменениях статуса')}
                action={<Button variant="outline">{t('settings.enabled', 'Включено')}</Button>}
              />
              <PreferenceCard
                eyebrow={t('settings.digestCard', 'Сводки')}
                title={t('settings.projectDigest', 'Сводка по проекту')}
                description={t('settings.projectDigestDesc', 'Дневной digest по задачам, рискам и просроченным элементам')}
                action={<Button variant="outline">{t('settings.daily', 'Ежедневно')}</Button>}
              />
              <PreferenceCard
                eyebrow={t('settings.recruitmentCard', 'Recruitment')}
                title={t('settings.recruitmentAlerts', 'Сигналы по вакансиям и откликам')}
                description={t('settings.recruitmentAlertsDesc', 'Ускоряет реакцию на новых кандидатов и узкие места в pipeline')}
                action={<Button variant="outline">{t('settings.priorityOnly', 'Только важное')}</Button>}
              />
              <PreferenceCard
                eyebrow={t('settings.personalCard', 'Личное')}
                title={t('settings.focusMode', 'Спокойный режим')}
                description={t('settings.focusModeDesc', 'Оставляет только события, которые действительно требуют действия')}
                action={<Button variant="outline">{t('settings.curated', 'Отобрано')}</Button>}
              />
            </div>
          </SettingsSection>

          <SettingsSection
            id="security"
            icon={Shield}
            title={t('settings.security')}
            description={t('settings.consentSectionDesc', 'Доступ, согласие и статус защиты для текущей организации.')}
          >
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_0.9fr]">
              <div className="rounded-[24px] border border-border bg-background p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10">
                    <Shield className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {t('settings.consent', 'Согласие')}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t('settings.securityCaption', 'Статус соответствия для активной организации')}
                    </p>
                  </div>
                </div>

                <div className="mt-5">
                  {!orgId ? (
                    <InlineAlert
                      icon={AlertTriangle}
                      tone="warning"
                      title={t('settings.noOrganization', 'Организация не выбрана')}
                      description={t('settings.joinOrgForConsent')}
                    />
                  ) : consentLoading ? (
                    <p className="text-sm text-muted-foreground">{t('settings.loadingStatus')}</p>
                  ) : consent?.accepted ? (
                    <InlineAlert
                      icon={CheckCircle2}
                      tone="success"
                      title={t('settings.consentActive')}
                      description={t('settings.consentAccepted')}
                      badge={t('settings.active')}
                    />
                  ) : (
                    <div className="space-y-4">
                      <InlineAlert
                        icon={XCircle}
                        tone="pending"
                        title={t('settings.consentNotAccepted')}
                        description={t('settings.consentRequired')}
                        badge={t('settings.pending', 'Ожидает')}
                      />
                      <Button onClick={handleAcceptConsent} disabled={consentLoading}>
                        {t('settings.acceptConsent')}
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid gap-4">
                <PreferenceCard
                  eyebrow={t('settings.accessCard', 'Доступ')}
                  title={org?.role || t('settings.noRole', 'Без роли')}
                  description={t('settings.accessDesc', 'Текущая роль определяет доступ к HR, финансам и recruiting-модулям')}
                  action={<Button variant="outline">{t('settings.viewAccess', 'Прозрачно')}</Button>}
                />
                <PreferenceCard
                  eyebrow={t('settings.integrityCard', 'Статус')}
                  title={t('settings.integrityValue', 'Контрольная точка безопасности')}
                  description={t('settings.integrityDesc', 'Выход, согласие и организационный контекст собраны в одной понятной зоне')}
                  action={<Button variant="outline">{t('settings.ok', 'OK')}</Button>}
                />
              </div>
            </div>
          </SettingsSection>

          <SettingsSection
            id="workspace"
            icon={MonitorCog}
            title={t('settings.workspaceTitle', 'Рабочее пространство')}
            description={t('settings.workspaceSectionDesc', 'Как ведёт себя система в ежедневной работе.')}
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <PreferenceCard
                eyebrow={t('settings.workspaceCard', 'Workspace')}
                title={org?.orgName || t('settings.personalMode', 'Личный режим')}
                description={t('settings.workspaceRhythm', 'Навигация и контекст теперь ощущаются собраннее и ближе к modern app-patterns')}
                action={<Button variant="outline">{t('settings.live', 'Live')}</Button>}
              />
              <PreferenceCard
                eyebrow={t('settings.sidebarCard', 'Навигация')}
                title={t('settings.sidebarMode', 'Боковая панель и фокус')}
                description={t('settings.sidebarModeDesc', 'Секции сгруппированы так, чтобы нужное находилось быстрее и без визуального шума')}
                action={<Button variant="outline">{t('settings.optimized', 'Оптимизировано')}</Button>}
              />
            </div>
          </SettingsSection>

          <SettingsSection
            id="logout"
            icon={LogOut}
            title={t('settings.logoutTitle')}
            description={t('settings.logoutSubtitle')}
          >
            <div className="rounded-[24px] border border-destructive/20 bg-card p-5">
              <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
                {t('settings.logoutWarning')}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button variant="destructive" onClick={handleLogout}>
                  {t('settings.logoutButton')}
                </Button>
                <Button variant="outline" onClick={() => jumpToSection('account')}>
                  {t('settings.backToTop', 'Вернуться к профилю')}
                </Button>
              </div>
            </div>
          </SettingsSection>
        </div>
      </div>
    </div>
  )
}

function SettingsSection({
  id,
  icon: Icon,
  title,
  description,
  children,
}: {
  id: string
  icon: typeof UserRound
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section id={id} className="scroll-mt-24 rounded-[28px] border border-border bg-card p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-foreground">{title}</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

function SidebarSection({
  icon: Icon,
  title,
  description,
  active,
  onClick,
}: {
  icon: typeof UserRound
  title: string
  description: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-2xl px-4 py-3 text-left transition-all ${
        active
          ? 'bg-primary text-primary-foreground shadow-[0_14px_34px_-24px_rgba(37,99,235,0.8)]'
          : 'text-foreground hover:bg-accent'
      }`}
    >
      <div className="flex items-start gap-3">
        <div className={`mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl ${active ? 'bg-white/15' : 'bg-primary/10'}`}>
          <Icon className={`h-4 w-4 ${active ? 'text-primary-foreground' : 'text-primary'}`} />
        </div>
        <div className="min-w-0">
          <p className={`text-sm font-semibold ${active ? 'text-primary-foreground' : 'text-foreground'}`}>{title}</p>
          <p className={`mt-1 text-xs leading-5 ${active ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
            {description}
          </p>
        </div>
      </div>
    </button>
  )
}

function PreferenceCard({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string
  title: string
  description: string
  action: React.ReactNode
}) {
  return (
    <div className="rounded-[24px] border border-border bg-background p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">{eyebrow}</p>
      <div className="mt-3 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-base font-semibold text-foreground">{title}</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
        </div>
        <div className="shrink-0">{action}</div>
      </div>
    </div>
  )
}

function ProfileAvatar({
  fullName,
  avatarUrl,
}: {
  fullName: string | null
  avatarUrl: string | null
}) {
  const initials = (fullName || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  if (avatarUrl) {
    return (
      <AvatarImage
        src={avatarUrl}
        name={fullName}
        alt={fullName || 'Avatar'}
        className="h-20 w-20 rounded-[28px] object-cover ring-1 ring-border"
        fallbackClassName="rounded-[28px] text-lg"
      />
    )
  }

  return (
    <div className="flex h-20 w-20 items-center justify-center rounded-[28px] bg-[linear-gradient(135deg,rgba(244,114,182,0.16),rgba(251,191,36,0.18),rgba(59,130,246,0.16))] text-lg font-semibold text-foreground ring-1 ring-border">
      {initials}
    </div>
  )
}

function ProfileChip({
  icon: Icon,
  label,
}: {
  icon: typeof UserRound
  label: string
}) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background/90 px-3 py-1.5 text-xs font-medium text-foreground">
      <Icon className="h-3.5 w-3.5 text-primary" />
      {label}
    </div>
  )
}

function CompactMetric({
  title,
  value,
  hint,
}: {
  title: string
  value: string
  hint: string
}) {
  return (
    <div className="rounded-[24px] border border-border bg-background/90 p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">{title}</p>
      <p className="mt-3 text-lg font-semibold tracking-tight text-foreground">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
    </div>
  )
}

function ThemePreview({
  active,
  title,
  description,
  onClick,
}: {
  active: boolean
  title: string
  description: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-[24px] border p-4 text-left transition-all ${
        active
          ? 'border-primary bg-primary/5 shadow-[0_12px_40px_-28px_rgba(37,99,235,0.8)]'
          : 'border-border bg-card hover:border-primary/40'
      }`}
    >
      <div className={`mb-4 h-24 rounded-[18px] border ${
        active ? 'border-primary/30 bg-[linear-gradient(135deg,rgba(37,99,235,0.1),rgba(244,114,182,0.08),rgba(251,191,36,0.12))]' : 'border-border bg-background'
      }`} />
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">{title}</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
        </div>
        {active ? (
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            Активна
          </span>
        ) : null}
      </div>
    </button>
  )
}

function InlineAlert({
  icon: Icon,
  tone,
  title,
  description,
  badge,
}: {
  icon: typeof AlertTriangle
  tone: 'warning' | 'success' | 'pending'
  title: string
  description: string
  badge?: string
}) {
  const toneClass =
    tone === 'success'
      ? 'border-emerald-500/20 bg-emerald-500/[0.05]'
      : tone === 'warning'
        ? 'border-amber-500/20 bg-amber-500/[0.05]'
        : 'border-border bg-muted/25'
  const iconClass =
    tone === 'success'
      ? 'text-emerald-600'
      : tone === 'warning'
        ? 'text-amber-600'
        : 'text-amber-600'

  return (
    <div className={`flex items-start justify-between gap-4 rounded-[20px] border p-4 ${toneClass}`}>
      <div className="flex items-start gap-3">
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconClass}`} />
        <div>
          <p className="text-sm font-semibold text-foreground">{title}</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
        </div>
      </div>
      {badge ? (
        <span className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
          {badge}
        </span>
      ) : null}
    </div>
  )
}
