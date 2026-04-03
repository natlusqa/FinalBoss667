import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Briefcase, Globe, Mail, MapPin, Pencil, Shield } from 'lucide-react'
import { getExploreUser } from '@/api/explore'
import { EmptyState } from '@/components/shared/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { ROLE_LABELS } from '@/types'

export default function PublicUserPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { userId = '' } = useParams()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['explore-user', userId],
    queryFn: () => getExploreUser(userId).then((res) => res.data),
    enabled: Boolean(userId),
  })

  const skills = useMemo(() => {
    if (!data?.skills) return []
    return Array.isArray(data.skills) ? data.skills : String(data.skills).split(',').map((item) => item.trim()).filter(Boolean)
  }, [data?.skills])

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (isError || !data) {
    return (
      <EmptyState
        icon={Mail}
        title={t('search.noResults', 'Ничего не найдено')}
        description={t('search.tryDifferent', 'Попробуйте изменить запрос или фильтры')}
      />
    )
  }

  const fullName =
    [data.last_name, data.first_name, data.patronymic].filter(Boolean).join(' ') ||
    data.full_name ||
    data.email
  const initials = fullName
    .split(' ')
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title={fullName}
        description={data.bio || 'Публичный профиль пользователя из поиска.'}
        eyebrow={t('search.users', 'Пользователи')}
        badge={
          data.org_role ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-muted-foreground">
              <Shield className="h-3 w-3" />
              {ROLE_LABELS[data.org_role]}
            </span>
          ) : undefined
        }
      />

      <section className="rounded-3xl border border-border bg-card p-6">
        <div className="flex flex-col gap-6 sm:flex-row">
          {data.avatar_url ? (
            <img src={data.avatar_url} alt={fullName} className="h-28 w-28 rounded-full object-cover ring-1 ring-border" />
          ) : (
            <div className="flex h-28 w-28 items-center justify-center rounded-full bg-primary/10 text-3xl font-semibold text-primary ring-1 ring-border">
              {initials}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-2">
                <h2 className="text-2xl font-semibold text-foreground">{fullName}</h2>
                {(data.position || data.specialty) && (
                  <p className="text-sm text-muted-foreground">{[data.position, data.specialty].filter(Boolean).join(' · ')}</p>
                )}
              </div>
              {data.is_self && (
                <Button variant="outline" onClick={() => navigate('/profile/settings')} className="gap-2">
                  <Pencil className="h-4 w-4" />
                  Edit Profile
                </Button>
              )}
            </div>

            <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1.5">
                <Mail className="h-4 w-4" />
                {data.email}
              </span>
              {data.city && (
                <span className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1.5">
                  <MapPin className="h-4 w-4" />
                  {data.city}
                </span>
              )}
              {data.position && (
                <span className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1.5">
                  <Briefcase className="h-4 w-4" />
                  {data.position}
                </span>
              )}
              {data.portfolio_url && (
                <a
                  href={data.portfolio_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-foreground transition-colors hover:bg-accent"
                >
                  <Globe className="h-4 w-4" />
                  {data.portfolio_url.replace(/^https?:\/\//, '')}
                </a>
              )}
            </div>

            {skills.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {skills.slice(0, 8).map((skill) => (
                  <span key={skill} className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                    {skill}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
