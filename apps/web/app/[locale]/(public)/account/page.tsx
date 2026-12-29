'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { listCourses } from '@/lib/api/endpoints/catalog'
import { myCourses } from '@/lib/api/endpoints/learning'
import { useSession } from '@/lib/auth/session'
import { ButtonLink, TextLink } from '@/components/ui/button'
import { EmptyState, ProgressBar, StatusBadge } from '@/components/ui/display'
import { QueryView } from '@/components/ui/query-view'
import { CardGrid, CourseCard, TeacherLine, Thumb } from '@/components/kit/course-bits'
import { groundOf } from '@/components/kit/subject-art'
import { ownedProps } from '@/features/catalog/use-owned'
import { InReviewNotes, useInReview } from '@/features/checkout/in-review'

/** W1-21: welcome, the course to go on with, figures, enrolled courses, recommendations. */
export default function MyLearningPage() {
  const t = useTranslations('account')
  const { user } = useSession()
  const q = useQuery({ queryKey: ['learning', 'myCourses'], queryFn: myCourses })
  const catalog = useQuery({
    queryKey: ['catalog', 'courses', { pageSize: 12 }],
    queryFn: () => listCourses({ pageSize: 12 }),
  })
  const inReview = useInReview()
  const first = user?.fullName.split(' ')[0] ?? ''
  return (
    <QueryView query={q}>
      {(list) => {
        const active = list.filter((e) => e.status === 'ACTIVE' && e.course)
        const ended = list.filter((e) => e.status !== 'ACTIVE' && e.course)
        const last =
          active.find((e) => e.progressPercent < 100 && e.lastAccessedAt) ??
          active.find((e) => e.progressPercent < 100)
        const waiting = inReview.filter((o) => !active.some((e) => e.courseId === o.courseId))
        const owned = new Set([...list, ...waiting].map((x) => x.courseId))
        const recommended = (catalog.data?.items ?? []).filter((c) => !owned.has(c.id)).slice(0, 3)
        const stats: [number, string][] = [
          [active.length, t('statActive')],
          [active.reduce((n, e) => n + e.lessonsDone, 0), t('statLessons')],
          [active.filter((e) => e.progressPercent >= 100).length, t('statCompleted')],
        ]
        return (
          <>
            <div className="flex flex-col gap-3 pt-2 sm:pt-6">
              <h1 className="page-title max-w-none!">{t('welcome', { name: first })}</h1>
              {!list.length && !waiting.length && (
                <p className="text-xl text-body">{t('pickFirst')}</p>
              )}
            </div>
            <InReviewNotes orders={waiting} />
            {!list.length ? (
              !waiting.length && (
                <EmptyState
                  title={t('emptyTitle')}
                  body={t('emptyBody')}
                  action={
                    <ButtonLink variant="primary" href="/courses">
                      {t('browse')}
                    </ButtonLink>
                  }
                />
              )
            ) : (
              <>
                {/* The one thing most visits are for, on the course's own colour. */}
                {last?.course && (
                  <div
                    data-theme="paper"
                    style={{ background: groundOf(last.course) }}
                    className="grid overflow-hidden rounded-glass sm:grid-cols-[1fr_minmax(0,44%)]"
                  >
                    <div className="flex min-w-0 flex-col items-start justify-between gap-8 p-6 sm:p-9">
                      <div className="flex flex-col gap-2">
                        <p className="text-lg">{t('continueLearning')}</p>
                        <h2 className="text-4xl leading-none text-balance sm:text-6xl">
                          {last.course.title}
                        </h2>
                      </div>
                      <div className="flex w-full flex-col items-start gap-5">
                        <div className="flex w-full max-w-[420px] flex-col gap-2 text-base">
                          {t('progressLine', { done: last.lessonsDone, total: last.lessonsTotal })}
                          <ProgressBar percent={last.progressPercent} />
                        </div>
                        <ButtonLink
                          variant="primary"
                          trailing="arrow"
                          href={ownedProps(last, last.course.slug).href!}
                        >
                          {t('resumeLesson')}
                        </ButtonLink>
                      </div>
                    </div>
                    <Thumb
                      course={last.course}
                      className="h-full rounded-none! max-sm:order-first"
                    />
                  </div>
                )}
                <ul className="flex flex-wrap gap-x-14 gap-y-5 py-3">
                  {stats.map(([n, label]) => (
                    <li key={label} className="flex items-baseline gap-3">
                      <b className="text-6xl leading-none font-bold tracking-tight sm:text-7xl">
                        {n}
                      </b>
                      <span className="text-lg text-body">{label}</span>
                    </li>
                  ))}
                </ul>
                <h2 className="pt-4 text-3xl sm:text-5xl">{t('yourCourses')}</h2>
                <CardGrid>
                  {active.map((e) => (
                    <CourseCard
                      key={e.courseId}
                      course={e.course!}
                      {...ownedProps(e, e.course!.slug)}
                    />
                  ))}
                  {ended.map((e) => (
                    <div key={e.courseId} className="flex flex-col items-start gap-3 glass p-6">
                      <div>
                        <StatusBadge status="REVOKED" />
                      </div>
                      <h3 className="text-2xl">{e.course!.title}</h3>
                      <TeacherLine teachers={e.course!.teachers} />
                      <p className="text-base text-body">{t('endedBody')}</p>
                      <TextLink href="/account/orders">{t('viewOrders')}</TextLink>
                    </div>
                  ))}
                </CardGrid>
              </>
            )}
            {recommended.length > 0 && (
              <>
                <h2 className="pt-4 text-3xl sm:text-5xl">{t('recommended')}</h2>
                <CardGrid>
                  {recommended.map((c) => (
                    <CourseCard key={c.id} course={c} />
                  ))}
                </CardGrid>
              </>
            )}
          </>
        )
      }}
    </QueryView>
  )
}
