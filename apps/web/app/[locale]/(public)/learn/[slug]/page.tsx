'use client'

import { useTranslations } from 'next-intl'
import { notFound, useParams } from 'next/navigation'
import { useEffect } from 'react'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { Link, useRouter } from '@/i18n/navigation'
import { ButtonLink, TextLink } from '@/components/ui/button'
import { Avatar, Banner, ErrorState, PageSkeleton, ProgressBar } from '@/components/ui/display'
import { Tabs } from '@/components/ui/tabs'
import { OutlineTree, flatItems } from '@/components/kit/outline-tree'
import { groundOf } from '@/components/kit/subject-art'
import { RichText } from '@/components/kit/rich-text'
import { Section } from '@/components/kit/sections'
import { PreviewBanner } from '@/features/catalog/buy-box'
import { useLearnCourse } from '@/features/learn/use-learn-course'
import { ReviewForm } from '@/features/reviews/review-form'

/** W1-22: progress, big Resume, Content / Overview tabs; at 100 % the completion panel + certificate. */
export default function CourseHomePage() {
  const t = useTranslations('learn')
  const errorMessage = useErrorMessage()
  const { slug } = useParams<{ slug: string }>()
  const router = useRouter()
  const s = useLearnCourse(slug)
  // Not enrolled: the course page is where they can buy it.
  useEffect(() => {
    if (s.notEnrolled) router.replace(`/courses/${slug}`)
  }, [s.notEnrolled, router, slug])
  if (s.error) {
    const e = s.error as { status?: number }
    if (e.status === 404) notFound()
    return (
      <Section>
        <ErrorState message={errorMessage(s.error)} onRetry={s.retry} />
      </Section>
    )
  }
  if (s.loading || !s.course || s.notEnrolled)
    return (
      <Section>
        <PageSkeleton />
      </Section>
    )
  const { course, progress, tree = [] } = s
  const first = flatItems(tree)[0]?.id
  const resume = progress?.lastNodeId ?? first
  const done = progress && progress.lessonsTotal > 0 && progress.percent >= 100
  return (
    <>
      <PreviewBanner course={course} />
      <Section>
        <nav aria-label={t('breadcrumb')} className="flex gap-2 text-base text-muted">
          <Link href={s.preview ? `/courses/${slug}` : '/account'} className="hover:underline">
            {t(s.preview ? 'coursePage' : 'myLearning')}
          </Link>
          <span aria-hidden>/</span>
          <span className="font-bold text-ink">{course.title}</span>
        </nav>
        <h1 className="page-title">{course.title}</h1>
        {s.ended ? (
          <Banner
            tone="error"
            actions={
              <ButtonLink size="sm" variant="dark" href="/account/orders">
                {t('viewOrders')}
              </ButtonLink>
            }
          >
            {t('accessEnded')}
          </Banner>
        ) : done ? (
          <div
            data-theme="paper"
            style={{ background: groundOf(course.title) }}
            className="flex flex-col gap-3 rounded-glass p-6 sm:p-9"
          >
            <h2 className="text-4xl sm:text-6xl">{t('finished')}</h2>
            <p className="text-lg">{t('finishedBody')}</p>
            <div className="flex flex-wrap gap-2">
              <ButtonLink size="sm" variant="dark" icon="cert" href={`/learn/${slug}/certificate`}>
                {t('certificate')}
              </ButtonLink>
              {resume && (
                <ButtonLink size="sm" href={`/learn/${slug}/${resume}`}>
                  {t('review')}
                </ButtonLink>
              )}
            </div>
          </div>
        ) : (
          <div
            data-theme="paper"
            style={{ background: groundOf(course.title) }}
            className="flex flex-col gap-6 rounded-glass p-6 text-base sm:p-9"
          >
            {progress && (
              <ProgressBar
                percent={progress.percent}
                label={`${progress.lessonsDone}/${progress.lessonsTotal}`}
              />
            )}
            <div className="flex flex-wrap items-center gap-3">
              {resume && (
                <ButtonLink variant="primary" trailing="arrow" href={`/learn/${slug}/${resume}`}>
                  {progress?.lastNodeId ? t('resume') : t('start')}
                </ButtonLink>
              )}
              {progress && (
                <span>
                  {t('doneOf', { done: progress.lessonsDone, total: progress.lessonsTotal })}
                </span>
              )}
            </div>
          </div>
        )}
        {!s.preview && !s.ended && <ReviewForm courseId={course.id} />}
        <Tabs
          label={course.title}
          tabs={[
            {
              id: 'content',
              label: t('content'),
              content: () => (
                <div className="glass p-2">
                  <OutlineTree
                    nodes={tree}
                    mode="learn"
                    slug={slug}
                    currentId={progress?.lastNodeId ?? undefined}
                  />
                </div>
              ),
            },
            {
              id: 'overview',
              label: t('overview'),
              content: () => (
                <div className="flex flex-col gap-4">
                  <RichText doc={course.overview} />
                  {course.teachers.map((x) => (
                    <div key={x.id} className="flex items-center gap-3">
                      <Avatar name={x.fullName} url={x.avatarUrl} size={48} />
                      <div>
                        <TextLink href={`/teachers/${x.id}`}>{x.fullName}</TextLink>
                        {x.headline && <p className="text-sm text-muted">{x.headline}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              ),
            },
          ]}
        />
      </Section>
    </>
  )
}
