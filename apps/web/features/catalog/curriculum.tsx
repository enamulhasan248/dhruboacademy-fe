import { useTranslations } from 'next-intl'
import type { CourseDetail, OutlineNode } from '@/lib/api/types'
import { Icon } from '@/components/ui/icon'
import { Tag } from '@/components/ui/display'
import { counts, flatItems, isContainer, Row } from '@/components/kit/outline-tree'

/** Public curriculum: one card per chapter, each drawing its lessons as a path of connected nodes (after the logo). */
export function Curriculum({ course, outline }: { course: CourseDetail; outline: OutlineNode[] }) {
  const t = useTranslations('course')
  const o = useTranslations('outline')
  const items = flatItems(outline)
  const hasQuiz = items.some((n) => n.nodeType === 'QUIZ')
  const hasFree = items.some((n) => n.isFreePreview)
  // Open the chapter a visitor can try; the rest stay closed so the whole course fits on a screen.
  const openId = (
    outline.find((n) => flatItems(n.children).some((x) => x.isFreePreview)) ?? outline[0]
  )?.id
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="flex flex-col gap-1">
          <h2 className="text-[20px] sm:text-[22px]">{t('outline')}</h2>
          {items.length > 0 && (
            <p className="text-sm text-body">
              {t('chapterCount', { n: course.counts.chapters })} ·{' '}
              {o('counts', counts({ children: outline }))}
            </p>
          )}
        </div>
        {items.length > 0 && (
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-body">
            {hasFree && (
              <li className="flex items-center gap-1.5">
                <Dot free /> {o('legendFree')}
              </li>
            )}
            <li className="flex items-center gap-1.5">
              <Dot /> {o('locked')}
            </li>
            {hasQuiz && (
              <li className="flex items-center gap-1.5">
                <Dot quiz /> {o('legendQuiz')}
              </li>
            )}
          </ul>
        )}
      </div>
      {outline.length === 0 && <p className="text-sm text-body">{t('outlineEmpty')}</p>}
      {outline.map((n) =>
        isContainer(n.nodeType) ? (
          <Chapter key={n.id} chapter={n} slug={course.slug} open={n.id === openId} />
        ) : (
          <div key={n.id} className="glass p-1.5">
            <Row n={n} mode="public" slug={course.slug} />
          </div>
        ),
      )}
    </section>
  )
}

function Chapter({ chapter, slug, open }: { chapter: OutlineNode; slug: string; open: boolean }) {
  const o = useTranslations('outline')
  const items = flatItems(chapter.children)
  const free = items.filter((n) => n.isFreePreview).length
  return (
    <details open={open} className="group glass">
      <summary className="flex cursor-pointer list-none items-start gap-3 rounded-[18px] px-4 py-3.5 hover:bg-hover sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-col gap-2.5">
          <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
            <span className="text-[16px] font-semibold">{chapter.title}</span>
            <span className="flex items-center gap-2.5 text-xs text-body">
              {free > 0 && <Tag color="bg-mint">{o('freeCount', { n: free })}</Tag>}
              {o('counts', counts(chapter))}
            </span>
          </span>
          <span aria-hidden className="flex flex-wrap items-center gap-y-1.5">
            {items.map((n, i) => (
              <span key={n.id} className="flex items-center">
                {i > 0 && <span className="h-px w-3 bg-field sm:w-4" />}
                <Dot free={n.isFreePreview} quiz={n.nodeType === 'QUIZ'} />
              </span>
            ))}
          </span>
        </span>
        <Icon
          name="down"
          className="mt-0.5 text-muted transition-transform duration-300 ease-out-soft group-open:rotate-180"
        />
      </summary>
      <div className="mx-1.5 border-t border-line py-1.5">
        {chapter.children.map((n) => (
          <Row key={n.id} n={n} mode="public" slug={slug} />
        ))}
      </div>
    </details>
  )
}

/** Filled = free to open, hollow = locked, diamond = quiz. */
function Dot({ free, quiz }: { free?: boolean; quiz?: boolean }) {
  return (
    <span
      aria-hidden
      className={`size-2.5 shrink-0 border-[1.5px] ${quiz ? 'scale-90 rotate-45 rounded-[2px]' : 'rounded-full'} ${free ? 'border-brand bg-brand' : 'border-muted'}`}
    />
  )
}
