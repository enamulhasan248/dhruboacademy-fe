'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { getCourse, getCourseOutline } from '@/lib/api/endpoints/catalog'
import { getNode, type ProgressNode } from '@/lib/api/endpoints/learning'
import { isApiError } from '@/lib/api/errors'
import { canPreview, isStaff } from '@/lib/auth/permissions'
import { useSession } from '@/lib/auth/session'
import { useFacts } from '@/lib/facts'
import { useFormat } from '@/lib/format/use-format'
import { ButtonLink } from '@/components/ui/button'
import { Banner, PageSkeleton } from '@/components/ui/display'
import { Dialog } from '@/components/ui/dialog'
import { QueryView } from '@/components/ui/query-view'
import { PageBody } from '@/components/kit/sections'
import { PreviewBanner } from '@/features/catalog/buy-box'
import { TrackEvent } from '@/features/catalog/track-event'
import { LearnShell } from '@/features/learn/learn-shell'
import { LessonContent } from '@/features/learn/lesson-content'

/** W1-05: a free-preview lesson in the player layout, with a buy banner; locked items open a paywall. */
export default function PreviewPage() {
  const { slug, nodeId } = useParams<{ slug: string; nodeId: string }>()
  const { status } = useSession()
  const data = useQuery({
    queryKey: ['catalog', 'course', slug, 'preview'],
    queryFn: async () => {
      const [course, outline] = await Promise.all([getCourse(slug), getCourseOutline(slug)])
      return { course, outline }
    },
  })
  // Render the lesson only after the session check: on a full page load (prerendered fallback shell, resumed
  // in the browser) committing the data on the first pass left the page on its skeleton for good.
  if (status === 'loading')
    return (
      <PageBody>
        <PageSkeleton />
      </PageBody>
    )
  return (
    <QueryView
      query={data}
      loading={
        <PageBody>
          <PageSkeleton />
        </PageBody>
      }
    >
      {(d) => <Preview {...d} slug={slug} nodeId={nodeId} />}
    </QueryView>
  )
}

function Preview({
  course,
  outline,
  slug,
  nodeId,
}: {
  course: Awaited<ReturnType<typeof getCourse>>
  outline: Awaited<ReturnType<typeof getCourseOutline>>
  slug: string
  nodeId: string
}) {
  const t = useTranslations('preview')
  const c = useTranslations('common')
  const f = useFormat()
  const refundDays = useFacts()?.refundDays
  const { status, user } = useSession()
  const staff = isStaff(user)
  // Admins and the course's teachers can open every lesson from here; other teachers only free ones.
  const opens = canPreview(user, course.id)
  const [paywall, setPaywall] = useState(false)
  const node = useQuery({ queryKey: ['node', nodeId, 'preview'], queryFn: () => getNode(nodeId) })
  const tree: ProgressNode[] = outline.map(function strip(n): ProgressNode {
    return { ...n, status: null, completedAt: null, children: n.children.map(strip) }
  })
  const buyHref =
    status === 'authenticated'
      ? `/checkout/${slug}`
      : { pathname: '/login', query: { returnTo: `/checkout/${slug}` } }
  const free = !Number(course.price)
  const locked = isApiError(node.error) && node.error.code === 'NOT_ENROLLED'
  return (
    <LearnShell
      title={course.title}
      slug={slug}
      tree={tree}
      currentId={nodeId}
      mode={opens ? 'learn' : 'preview'}
      backHref={`/courses/${slug}`}
      backLabel={t('backToCourse')}
      onLocked={() => setPaywall(true)}
      banner={
        opens ? (
          <PreviewBanner course={course} />
        ) : (
          <Banner
            tone="info"
            actions={
              !staff && (
                <ButtonLink size="sm" variant="dark" href={buyHref}>
                  {free ? t('lockedFree') : t('buy')}
                </ButtonLink>
              )
            }
          >
            {t(staff ? 'staffBanner' : 'buyBanner')}
          </Banner>
        )
      }
    >
      <div className="mx-auto flex w-full max-w-[980px] flex-col gap-7 px-4 pt-7 sm:px-10 sm:pt-12 pb-10">
        {node.isPending ? (
          <PageSkeleton />
        ) : node.data ? (
          <>
            <TrackEvent name="lesson_view" courseId={course.id} nodeId={nodeId} />
            <h1 className="text-title leading-[1.08] text-balance">
              {node.data.revision?.title ?? node.data.node.title}
            </h1>
            <LessonContent data={node.data} trackProgress={false} />
          </>
        ) : (
          <Banner
            tone="warning"
            actions={
              !staff && (
                <ButtonLink size="sm" variant="dark" href={buyHref}>
                  {t('buy')}
                </ButtonLink>
              )
            }
          >
            {locked ? t('lockedTitle') : t('backToCourse')}
          </Banner>
        )}
      </div>
      <Dialog
        open={paywall}
        onClose={() => setPaywall(false)}
        title={t('lockedTitle')}
        actions={
          <>
            {!staff && (
              <ButtonLink variant="primary" href={buyHref}>
                {free ? t('lockedFree') : t('buy')}
              </ButtonLink>
            )}
            {status !== 'authenticated' && (
              <ButtonLink
                href={{
                  pathname: '/login',
                  query: { returnTo: `/courses/${slug}/preview/${nodeId}` },
                }}
              >
                {t('login')}
              </ButtonLink>
            )}
          </>
        }
      >
        <p className="text-sm">
          {staff
            ? t('staffBanner')
            : free
              ? t('lockedFree')
              : t('lockedBody', { n: course.counts.lessons, price: f.money(course.price) })}
          {!staff && !free && !!refundDays && ` ${c('refundWithin', { days: refundDays })}`}
        </p>
      </Dialog>
    </LearnShell>
  )
}
