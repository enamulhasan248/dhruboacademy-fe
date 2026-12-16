'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { notFound, useParams } from 'next/navigation'
import { getNode, saveProgress, type ProgressNode } from '@/lib/api/endpoints/learning'
import { isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { RequireArea } from '@/components/auth/require-area'
import { Button, ButtonLink } from '@/components/ui/button'
import { Banner, ErrorState, PageSkeleton } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { PageBody } from '@/components/kit/sections'
import { PreviewBanner } from '@/features/catalog/buy-box'
import { TrackEvent } from '@/features/catalog/track-event'
import { LearnShell } from '@/features/learn/learn-shell'
import { LessonContent } from '@/features/learn/lesson-content'
import { QuizFlow } from '@/features/learn/quiz-flow'
import { useLearnCourse } from '@/features/learn/use-learn-course'

export default function PlayerPage() {
  return (
    <RequireArea
      area="account"
      fallback={
        <PageBody>
          <PageSkeleton />
        </PageBody>
      }
    >
      <Player />
    </RequireArea>
  )
}

/** Breadcrumb trail (chapter › section) for a node in the tree. */
function trail(nodes: ProgressNode[], id: string, path: string[] = []): string[] | null {
  for (const n of nodes) {
    if (n.id === id) return path
    const found = trail(n.children, id, [...path, n.title])
    if (found) return found
  }
  return null
}
function find(nodes: ProgressNode[], id: string): ProgressNode | undefined {
  for (const n of nodes) {
    const hit = n.id === id ? n : find(n.children, id)
    if (hit) return hit
  }
}

/** W1-23 (lesson) / W1-24…26 (quiz). Students: progress counted. Teachers and admins: preview mode. */
function Player() {
  const t = useTranslations('learn')
  const errorMessage = useErrorMessage()
  const qc = useQueryClient()
  const { slug, nodeId } = useParams<{ slug: string; nodeId: string }>()
  const s = useLearnCourse(slug)
  const node = useQuery({ queryKey: ['node', nodeId], queryFn: () => getNode(nodeId) })
  const complete = useMutation({
    mutationFn: () => saveProgress(nodeId, { completed: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['learning'] }),
  })

  if (s.error && (s.error as { status?: number }).status === 404) notFound()
  if (s.loading || !s.course)
    return (
      <PageBody>
        <PageSkeleton />
      </PageBody>
    )
  if (s.notEnrolled) notFound()
  const tree = s.tree ?? []
  const counted = !s.preview && !s.ended
  const status = find(tree, nodeId)?.status
  const crumbs = trail(tree, nodeId) ?? []

  let body: React.ReactNode
  const code = isApiError(node.error) ? node.error.code : null
  if (s.ended || code === 'NOT_ENROLLED')
    body = (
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
    )
  else if (node.isPending) body = <PageSkeleton />
  else if (code === 'NOT_FOUND')
    body = (
      <Banner
        tone="warning"
        actions={
          <ButtonLink size="sm" variant="dark" href={`/learn/${slug}`}>
            {t('backToCourse')}
          </ButtonLink>
        }
      >
        {t('removed')}
      </Banner>
    )
  else if (node.isError)
    body = <ErrorState message={errorMessage(node.error)} onRetry={() => node.refetch()} />
  else {
    const d = node.data!
    const nextHref = d.nextId ? `/learn/${slug}/${d.nextId}` : null
    body = (
      <>
        <TrackEvent name="lesson_view" courseId={d.node.courseId} nodeId={d.node.id} />
        {crumbs.length > 0 && <p className="text-xs text-muted">{crumbs.join(' / ')}</p>}
        {d.node.nodeType === 'QUIZ' && d.node.quizId ? (
          <QuizFlow key={d.node.quizId} quizId={d.node.quizId} nextHref={nextHref} />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-[22px] sm:text-[30px]">{d.revision?.title ?? d.node.title}</h1>
              {status === 'COMPLETED' && (
                <span className="flex items-center gap-1.5 text-xs text-muted">
                  <Icon name="check" size={14} /> {t('completed')}
                </span>
              )}
            </div>
            <LessonContent key={d.node.id} data={d} trackProgress={counted} />
          </>
        )}
        <div className="sticky bottom-3 flex flex-wrap justify-between gap-2 glass bg-white/80! p-2.5">
          {d.prevId ? (
            <ButtonLink icon="back" href={`/learn/${slug}/${d.prevId}`}>
              {t('previous')}
            </ButtonLink>
          ) : (
            <span />
          )}
          {counted && d.node.nodeType === 'LESSON' && status !== 'COMPLETED' && (
            <Button
              variant="dark"
              icon="check"
              pending={complete.isPending}
              disabled={complete.isSuccess}
              onClick={() => complete.mutate()}
            >
              {complete.isSuccess ? t('completed') : t('markComplete')}
            </Button>
          )}
          {nextHref ? (
            <ButtonLink
              variant="primary"
              trailing="arrow"
              href={nextHref}
              onClick={() =>
                counted &&
                d.node.nodeType === 'LESSON' &&
                status !== 'COMPLETED' &&
                complete.mutate()
              }
            >
              {t('next')}
            </ButtonLink>
          ) : (
            <ButtonLink variant="primary" href={`/learn/${slug}`}>
              {t('finishCourse')}
            </ButtonLink>
          )}
        </div>
      </>
    )
  }

  return (
    <LearnShell
      title={s.course.title}
      slug={slug}
      tree={tree}
      currentId={nodeId}
      percent={s.progress?.percent}
      mode="learn"
      backHref={s.preview ? `/courses/${slug}` : '/account'}
      backLabel={s.preview ? t('coursePage') : t('myLearning')}
      banner={<PreviewBanner course={s.course} />}
    >
      <div className="mx-auto flex w-full max-w-[900px] flex-col gap-5 px-4 py-5 sm:px-8 sm:py-7">
        {body}
      </div>
    </LearnShell>
  )
}
