import { useTranslations } from 'next-intl'
import type { CourseSummary } from '@/lib/api/types'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Avatar, ProgressBar, StatusBadge } from '@/components/ui/display'
import type { Drawn } from '@/lib/subjects'
import { groundOf, SubjectArt } from './subject-art'

// Course kit (prototype `thumb`, `courseCard`, price). No hooks besides i18n/format: usable on server and client.

/** Brand mark (client logo, Content/Logo.png). */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny static brand asset
    <img src="/brand/logo-mark.png" alt="" width={size} height={size} className="shrink-0" />
  )
}

/** “Dhrubo” over a spaced, brand-green “ACADEMY”, beside the mark; `stacked` = under it, as in the client's lockup. */
export function Logo({ stacked }: { stacked?: boolean }) {
  const t = useTranslations('common')
  return (
    <Link
      href="/"
      className={`flex shrink-0 items-center ${stacked ? 'flex-col gap-[5px]' : 'gap-2'}`}
      aria-label={t('home')}
    >
      <LogoMark size={stacked ? 34 : 32} />
      <span className={`flex flex-col leading-none ${stacked ? 'items-center' : ''}`} aria-hidden>
        <span className="text-lg font-bold tracking-[-.02em] text-ink">{t('brandWord')}</span>{' '}
        <span className="mt-[3px] text-[9px] font-semibold tracking-[.34em] text-brand uppercase [:lang(bn)_&]:tracking-[.05em]">
          {t('brandSub')}
        </span>
      </span>
    </Link>
  )
}

/** Course picture, always 16:9 (client update 2026-12-18): its photo, or a drawing on its subject's colour. */
export function Thumb({
  course,
  className,
}: {
  course: Drawn & Pick<CourseSummary, 'thumbnailUrl'>
  className?: string
}) {
  return (
    <div
      className={`poster aspect-video w-full shrink-0 rounded-glass ${className ?? ''}`}
      style={{ background: groundOf(course) }}
    >
      {course.thumbnailUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- API image redirect (D-043)
        <img src={course.thumbnailUrl} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <SubjectArt
          id={course.id}
          subject={course.subject}
          className="absolute top-1/2 left-1/2 h-[104%] -translate-1/2"
        />
      )}
    </div>
  )
}

/**
 * Course hashtags; each opens the catalog filtered by it (W1-02). Sits above the card's
 * full-card link (relative z-10) so it stays clickable.
 */
export function Hashtags({
  tags,
  max,
  className,
}: {
  tags?: string[]
  max?: number
  className?: string
}) {
  if (!tags?.length) return null
  return (
    <ul className={`relative z-10 flex flex-wrap gap-1.5 ${className ?? ''}`}>
      {tags.slice(0, max).map((tag) => (
        <li key={tag}>
          <Link
            href={{ pathname: '/courses', query: { tag } }}
            className="rounded-full bg-chip px-2.5 py-1 text-sm font-medium text-body hover:bg-glow hover:text-ink"
          >
            #{tag}
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function Price({ amount, className }: { amount: string; className?: string }) {
  const t = useTranslations('common')
  const f = useFormat()
  return <span className={className}>{Number(amount) ? f.money(amount) : t('free')}</span>
}

export function TeacherLine({ teachers }: { teachers: CourseSummary['teachers'] }) {
  const first = teachers[0]
  if (!first) return null
  return (
    <div className="flex items-center gap-2">
      <Avatar name={first.fullName} url={first.avatarUrl} size={26} />
      <span className="truncate text-base text-body">
        {teachers.map((x) => x.fullName).join(', ')}
      </span>
    </div>
  )
}

/** A course: its picture, title and what is inside, on no card. The title is the link (whole card clickable). */
export function CourseCard({
  course,
  href,
  owned,
  brief,
}: {
  course: CourseSummary
  href?: string
  owned?: { percent: number; done: number; total: number; ended?: boolean }
  /** Without teachers and hashtags (home page row). */
  brief?: boolean
}) {
  const t = useTranslations('common')
  const facts = [
    t('classesCount', { n: course.counts.lessons }),
    course.counts.pdfs > 0 && t('pdfCount', { n: course.counts.pdfs }),
    course.counts.quizzes > 0 && t('quizCount', { n: course.counts.quizzes }),
  ].filter(Boolean)
  return (
    <article className="course group relative flex h-full w-full min-w-0 flex-col gap-4">
      <Thumb course={course} />
      <div className="flex flex-1 flex-col gap-2">
        {owned?.ended && (
          <div>
            <StatusBadge status="REVOKED" />
          </div>
        )}
        <h3 className="text-2xl leading-[1.15] text-balance">
          <Link
            href={href ?? `/courses/${course.slug}`}
            draggable={false}
            className="after:absolute after:inset-0"
          >
            {course.title}
          </Link>
        </h3>
        <p className="text-base text-body">{facts.join(', ')}</p>
        {!brief && <TeacherLine teachers={course.teachers} />}
        {!brief && <Hashtags tags={course.hashtags} max={3} />}
        <div className="mt-auto pt-2">
          {owned ? (
            <div className="flex flex-col gap-2">
              <ProgressBar percent={owned.percent} label={`${owned.done}/${owned.total}`} />
              <span className="text-base font-semibold text-link">
                {owned.ended
                  ? t('accessEnded')
                  : owned.percent >= 100
                    ? t('completed')
                    : t('continue')}
              </span>
            </div>
          ) : (
            <div className="flex items-baseline justify-between gap-3">
              <Price amount={course.price} className="text-xl font-bold" />
              {/* The whole card is the link; this is its visible call to action. */}
              <span aria-hidden className="text-base font-semibold text-link">
                {t('enrollNow')}
              </span>
            </div>
          )}
        </div>
      </div>
    </article>
  )
}

/** Responsive grid: 1 / 2 / n columns (prototype `grid`). */
export function CardGrid({
  children,
  cols = 3,
  panel,
}: {
  children: React.ReactNode
  cols?: 3 | 4
  /** Beside a side panel: the third column waits for a wider screen. */
  panel?: boolean
}) {
  return (
    <div
      className={`grid grid-cols-1 gap-x-7 gap-y-12 sm:grid-cols-2 ${cols === 4 ? 'lg:grid-cols-4' : panel ? 'xl:grid-cols-3' : 'lg:grid-cols-3'}`}
    >
      {children}
    </div>
  )
}
