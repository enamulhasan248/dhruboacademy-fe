'use client'

import { Can } from '@/components/auth/can'
import { useTranslations } from 'next-intl'
import { ButtonLink } from '@/components/ui/button'
import { PageSkeleton, StatusBadge } from '@/components/ui/display'
import { LinkTabs } from '@/components/ui/tabs'
import { QueryView } from '@/components/ui/query-view'
import { PageBody } from '@/components/kit/sections'
import { Breadcrumb } from '@/components/kit/breadcrumb'
import { PageTransition } from '@/components/kit/motion'
import { useWorkspace } from '@/features/studio/use-workspace'
import { canOpen } from '@/lib/auth/permissions'
import { useSession } from '@/lib/auth/session'

/** W2-05: course header + tabs. Course-admin tabs simply don't exist for a plain teacher (D-011). */
export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('studio.ws')
  const { id, query, isAdmin } = useWorkspace()
  const { user } = useSession()
  const base = `/studio/courses/${id}`
  return (
    <QueryView
      query={query}
      loading={
        <PageBody>
          <PageSkeleton />
        </PageBody>
      }
    >
      {(c) => (
        <>
          <div className="px-4 pt-4 sm:px-7 sm:pt-[22px]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1.5">
                <Breadcrumb
                  items={[{ href: '/studio/courses', label: t('myCourses') }, { label: c.title }]}
                />
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-[20px] sm:text-[26px]">{c.title}</h1>
                  <StatusBadge status={c.status} />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <ButtonLink size="sm" icon="eye" href={`/courses/${c.slug}`}>
                  {t('preview')}
                </ButtonLink>
                {isAdmin && c.status !== 'PUBLISHED' && (
                  <Can perm="studio.courses.publish">
                    <ButtonLink size="sm" variant="primary" href={`${base}/settings`}>
                      {t('publish')}
                    </ButtonLink>
                  </Can>
                )}
              </div>
            </div>
            <div className="mt-4">
              <LinkTabs
                exact={false}
                label={t('tabs')}
                tabs={[
                  { href: base, label: t('overview') },
                  {
                    href: `${base}/content`,
                    label: t('content'),
                    match: [`${base}/lessons`, `${base}/quizzes`],
                  },
                  { href: `${base}/details`, label: t('details') },
                  { href: `${base}/students`, label: t('students') },
                  { href: `${base}/media`, label: t('media') },
                  { href: `${base}/deleted`, label: t('deleted') },
                  ...(isAdmin
                    ? [
                        { href: `${base}/team`, label: t('team') },
                        { href: `${base}/pricing`, label: t('pricing') },
                        { href: `${base}/history`, label: t('history') },
                        { href: `${base}/settings`, label: t('settings') },
                      ]
                    : []),
                ].filter((tab) => canOpen(user, tab.href))}
              />
            </div>
          </div>
          <PageTransition>
            <PageBody>{children}</PageBody>
          </PageTransition>
        </>
      )}
    </QueryView>
  )
}
