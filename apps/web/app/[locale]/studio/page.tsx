'use client'

import { canOpen } from '@/lib/auth/permissions'

import { useQueries, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { courseHistory, myStudioCourses } from '@/lib/api/endpoints/studio'
import { useSession } from '@/lib/auth/session'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { ButtonLink } from '@/components/ui/button'
import { Card, EmptyState, Kpi, PageHeader, StatusBadge } from '@/components/ui/display'
import { QueryView } from '@/components/ui/query-view'
import { CardGrid } from '@/components/kit/course-bits'
import { PageBody } from '@/components/kit/sections'
import { StudioCourseCard, useAuditLabel } from '@/features/studio/studio-bits'

/** W2-02: summary, course cards, needs attention, recent activity. */
export default function StudioDashboard() {
  const t = useTranslations('studio')
  const f = useFormat()
  const { user } = useSession()
  const label = useAuditLabel()
  const courses = useQuery({ queryKey: ['studio', 'courses'], queryFn: myStudioCourses })
  // Recent activity: the history of the courses this teacher administers (course history is CA-only).
  const admined = (courses.data ?? []).filter((c) => c.myRole === 'COURSE_ADMIN').slice(0, 3)
  const history = useQueries({
    queries: admined.map((c) => ({
      queryKey: ['studio', 'history', c.id, 'recent'],
      queryFn: () => courseHistory(c.id, { pageSize: 5 }),
    })),
  })
  const activity = history
    .flatMap((h, i) => (h.data?.items ?? []).map((r) => ({ ...r, course: admined[i].title })))
    .sort((a, b) => (a.occurredAt < b.occurredAt ? 1 : -1))
    .slice(0, 6)
  return (
    <PageBody>
      <PageHeader
        title={t('hello', { name: user?.fullName.split(' ')[0] ?? '' })}
        sub={t('helloSub')}
        actions={
          <ButtonLink
            variant="primary"
            icon="plus"
            hidden={!canOpen(user, '/studio/courses/new')}
            href="/studio/courses/new"
          >
            {t('createCourse')}
          </ButtonLink>
        }
      />
      <QueryView query={courses}>
        {(list) =>
          !list.length ? (
            <EmptyState
              title={t('firstTitle')}
              body={t('firstBody')}
              action={
                <ButtonLink
                  variant="primary"
                  hidden={!canOpen(user, '/studio/courses/new')}
                  href="/studio/courses/new"
                >
                  {t('firstAction')}
                </ButtonLink>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
                <Kpi label={t('kpiCourses')} value={list.length} />
                <Kpi
                  label={t('kpiStudents')}
                  value={f.number(list.reduce((s, c) => s + (c.students ?? 0), 0))}
                />
                <Kpi
                  label={t('kpiPublished')}
                  value={list.filter((c) => c.status === 'PUBLISHED').length}
                />
              </div>
              <h2 className="text-lg sm:text-[20px]">{t('myCourses')}</h2>
              <CardGrid>
                {list.map((c) => (
                  <StudioCourseCard key={c.id} course={c} />
                ))}
              </CardGrid>
              <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
                <Card>
                  <h2 className="text-base">{t('attention')}</h2>
                  {list.filter((c) => c.status !== 'PUBLISHED').length ? (
                    list
                      .filter((c) => c.status !== 'PUBLISHED')
                      .map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between gap-2.5 border-b border-hairline pb-2"
                        >
                          <Link
                            href={`/studio/courses/${c.id}`}
                            className="text-sm hover:underline"
                          >
                            {c.status === 'DRAFT'
                              ? t('needsPublish', { title: c.title })
                              : t('notOnSale', { title: c.title })}
                          </Link>
                          <StatusBadge status={c.status} />
                        </div>
                      ))
                  ) : (
                    <p className="text-sm text-muted">{t('allGood')}</p>
                  )}
                </Card>
                <Card>
                  <h2 className="text-base">{t('activity')}</h2>
                  {activity.length ? (
                    activity.map((r) => (
                      <div
                        key={r.id}
                        className="flex justify-between gap-2.5 border-b border-hairline pb-2 text-sm"
                      >
                        <span>
                          <b>{r.actorName ?? t('system')}</b> · {label(r)} ·{' '}
                          <span className="text-muted">{r.course}</span>
                        </span>
                        <span className="shrink-0 text-xs text-muted">
                          {f.dateTime(r.occurredAt)}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted">{t('noActivity')}</p>
                  )}
                </Card>
              </div>
            </>
          )
        }
      </QueryView>
    </PageBody>
  )
}
