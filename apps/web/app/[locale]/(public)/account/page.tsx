'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { listCourses } from '@/lib/api/endpoints/catalog'
import { myCourses } from '@/lib/api/endpoints/learning'
import { useSession } from '@/lib/auth/session'
import { ButtonLink, TextLink } from '@/components/ui/button'
import { EmptyState, ProgressBar, StatusBadge, Tag } from '@/components/ui/display'
import { Icon, type IconName } from '@/components/ui/icon'
import { QueryView } from '@/components/ui/query-view'
import { CardGrid, CourseCard, TeacherLine, Thumb } from '@/components/kit/course-bits'
import { ownedProps } from '@/features/catalog/use-owned'

const stagger = (i: number) => ({ animationDelay: `${i * 80}ms` })

/** W1-21 (glass redesign): welcome, stats, continue card, enrolled courses, recommendations. */
export default function MyLearningPage() {
  const t = useTranslations('account')
  const { user } = useSession()
  const q = useQuery({ queryKey: ['learning', 'myCourses'], queryFn: myCourses })
  const catalog = useQuery({
    queryKey: ['catalog', 'courses', { pageSize: 12 }],
    queryFn: () => listCourses({ pageSize: 12 }),
  })
  const first = user?.fullName.split(' ')[0] ?? ''
  return (
    <QueryView query={q}>
      {(list) => {
        const active = list.filter((e) => e.status === 'ACTIVE' && e.course)
        const ended = list.filter((e) => e.status !== 'ACTIVE' && e.course)
        const last =
          active.find((e) => e.progressPercent < 100 && e.lastAccessedAt) ??
          active.find((e) => e.progressPercent < 100)
        const owned = new Set(list.map((e) => e.courseId))
        const recommended = (catalog.data?.items ?? []).filter((c) => !owned.has(c.id)).slice(0, 3)
        const stats: [IconName, number, string][] = [
          ['book', active.length, t('statActive')],
          ['check', active.reduce((n, e) => n + e.lessonsDone, 0), t('statLessons')],
          ['cert', active.filter((e) => e.progressPercent >= 100).length, t('statCompleted')],
        ]
        return (
          <>
            <div className="flex flex-col gap-1.5">
              <h1 className="animate-fade-in text-3xl sm:text-[40px]">
                {t('welcome', { name: first })}
              </h1>
              <p className="animate-fade-in text-base text-body" style={stagger(1)}>
                {last?.course
                  ? t('throughCourse', {
                      n: Math.round(last.progressPercent),
                      course: last.course.title,
                    })
                  : !list.length && t('pickFirst')}
              </p>
            </div>
            {!list.length ? (
              <EmptyState
                title={t('emptyTitle')}
                body={t('emptyBody')}
                action={
                  <ButtonLink variant="primary" href="/courses">
                    {t('browse')}
                  </ButtonLink>
                }
              />
            ) : (
              <>
                <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {stats.map(([icon, n, label], i) => (
                    <li
                      key={label}
                      className="flex animate-fade-in items-center gap-3 glass p-4 lift"
                      style={stagger(i)}
                    >
                      <span className="flex size-[38px] shrink-0 items-center justify-center rounded-[11px] bg-surface/90 text-body">
                        <Icon name={icon} size={19} />
                      </span>
                      <span className="text-base font-semibold">
                        {n} <span className="font-medium">{label}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                {last?.course && (
                  <div
                    className="flex animate-fade-in flex-col gap-[22px] glass bg-white/75! p-4 sm:flex-row sm:items-center"
                    style={stagger(3)}
                  >
                    <div className="relative shrink-0 sm:w-[230px]">
                      <Thumb course={last.course} height={132} showLanguage={false} />
                      <span className="absolute bottom-2.5 left-3">
                        <Tag color="bg-white/85">{last.course.title}</Tag>
                      </span>
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                      <h2 className="text-[22px]">{t('continueLearning')}</h2>
                      <span className="text-sm text-body">
                        {t('progressLine', { done: last.lessonsDone, total: last.lessonsTotal })}
                      </span>
                      <ProgressBar
                        percent={last.progressPercent}
                        color="bg-[linear-gradient(90deg,#7dd3fc,#38bdf8)]"
                      />
                      <div className="mt-1">
                        <ButtonLink
                          variant="primary"
                          trailing="arrow"
                          className="rounded-full!"
                          href={ownedProps(last, last.course.slug).href!}
                        >
                          {t('resumeLesson')}
                        </ButtonLink>
                      </div>
                    </div>
                  </div>
                )}
                <h2 className="text-[22px]">{t('yourCourses')}</h2>
                <CardGrid>
                  {active.map((e, i) => (
                    <div key={e.courseId} className="flex animate-fade-in" style={stagger(i)}>
                      <CourseCard course={e.course!} {...ownedProps(e, e.course!.slug)} />
                    </div>
                  ))}
                  {ended.map((e) => (
                    <div key={e.courseId} className="flex flex-col gap-2 glass p-[22px]">
                      <div>
                        <StatusBadge status="REVOKED" />
                      </div>
                      <h3 className="text-base">{e.course!.title}</h3>
                      <TeacherLine teachers={e.course!.teachers} />
                      <p className="text-[13px] text-muted">{t('endedBody')}</p>
                      <TextLink href="/account/orders">{t('viewOrders')}</TextLink>
                    </div>
                  ))}
                </CardGrid>
              </>
            )}
            {recommended.length > 0 && (
              <>
                <h2 className="text-[22px]">{t('recommended')}</h2>
                <CardGrid>
                  {recommended.map((c, i) => (
                    <div key={c.id} className="flex animate-fade-in" style={stagger(i)}>
                      <CourseCard course={c} />
                    </div>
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
