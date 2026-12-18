import { useTranslations } from 'next-intl'
import type { CourseSummary } from '@/lib/api/types'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Avatar, ProgressBar, StatusBadge } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { artFor, subjectOf } from '@/lib/subjects'

// Course kit (prototype `thumb`, `courseCard`, price). No hooks besides i18n/format: usable on server and client.

/** Brand mark (client logo, Content/Logo.png). Glows softly in dark mode. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny static brand asset
    <img
      src="/brand/logo-mark.png"
      alt=""
      width={size}
      height={size}
      className="shrink-0 dark:drop-shadow-[0_0_10px_rgb(46_230_182/0.35)]"
    />
  )
}

/** Prototype `wordmark`: “Dhrubo” over a spaced, brand-green “ACADEMY”. */
export function Logo({ small }: { small?: boolean }) {
  const t = useTranslations('common')
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2" aria-label={t('home')}>
      <LogoMark size={small ? 28 : 32} />
      <span className="flex flex-col leading-none" aria-hidden>
        <span
          className={`font-[family-name:var(--font-heading)] font-bold tracking-[-.02em] text-ink ${small ? 'text-[14px]' : 'text-[17px]'}`}
        >
          {t('brandWord')}
        </span>
        <span
          className={`mt-[3px] font-semibold text-brand uppercase tracking-[.34em] [:lang(bn)_&]:tracking-[.05em] ${small ? 'text-[7.5px]' : 'text-[9px]'}`}
        >
          {t('brandSub')}
        </span>
      </span>
    </Link>
  )
}

/**
 * Course image, or the subject art from the client boards (light and dark versions, swapped by CSS).
 * Always 16:9 (client update 2026-12-18); the width comes from the container.
 */
export function Thumb({
  course,
  overlay,
  className,
}: {
  course: Pick<CourseSummary, 'id' | 'title' | 'thumbnailUrl'>
  overlay?: React.ReactNode
  className?: string
}) {
  const art = artFor(course.title)
  return (
    <div
      className={`relative aspect-video w-full shrink-0 overflow-hidden rounded-[14px] border border-glass-edge bg-surface ${className ?? ''}`}
    >
      {/* eslint-disable @next/next/no-img-element -- API image redirect (D-043) and static art */}
      {course.thumbnailUrl ? (
        <img src={course.thumbnailUrl} alt="" className="size-full object-cover" />
      ) : (
        <>
          <img
            src={art.light}
            alt=""
            loading="lazy"
            className="size-full object-cover dark:hidden"
          />
          <img
            src={art.dark}
            alt=""
            loading="lazy"
            className="hidden size-full object-cover dark:block"
          />
        </>
      )}
      {/* eslint-enable @next/next/no-img-element */}
      {overlay}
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
            className="rounded-full border border-line bg-chip px-2 py-0.5 text-[11px] font-semibold text-accent hover:bg-hover"
          >
            #{tag}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Small frosted label laid over a thumbnail corner. */
function ThumbTag({ children, right }: { children: React.ReactNode; right?: boolean }) {
  return (
    <span
      className={`absolute top-2.5 rounded-full border border-glass-edge bg-glass-hover px-2.5 py-0.5 text-[11px] font-semibold text-ink backdrop-blur-md ${right ? 'right-2.5' : 'left-2.5'}`}
    >
      {children}
    </span>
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
      <Avatar name={first.fullName} url={first.avatarUrl} size={24} />
      <span className="truncate text-[12px] text-muted">
        {teachers.map((x) => x.fullName).join(', ')}
      </span>
    </div>
  )
}

/** Prototype `courseCard` (public, owned and studio variants). The title is the link (whole card clickable). */
export function CourseCard({
  course,
  href,
  owned,
  studio,
}: {
  course: CourseSummary
  href?: string
  owned?: { percent: number; done: number; total: number; ended?: boolean }
  studio?: { status: string; students: number; edited: string }
}) {
  const t = useTranslations('common')
  const s = useTranslations('subjects')
  const target = href ?? `/courses/${course.slug}`
  const subject = subjectOf(course.title)
  const free = !Number(course.price)
  const mentor = course.teachers[0]
  return (
    <article className="relative flex w-full min-w-0 flex-col glass p-3 lift hover:bg-glass-hover">
      <Thumb
        course={course}
        overlay={(free || subject) && <ThumbTag right>{free ? t('free') : s(subject!)}</ThumbTag>}
      />
      <div className="flex flex-1 flex-col gap-2 px-1.5 pt-3.5 pb-1.5">
        {(studio || owned?.ended) && (
          <div className="flex flex-wrap gap-1.5">
            {studio && <StatusBadge status={studio.status} />}
            {owned?.ended && <StatusBadge status="REVOKED" />}
          </div>
        )}
        <h3 className="text-lg leading-snug">
          <Link href={target} className="after:absolute after:inset-0 after:rounded-[18px]">
            {course.title}
          </Link>
        </h3>
        <Hashtags tags={course.hashtags} max={3} />
        {mentor && (
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar name={mentor.fullName} url={mentor.avatarUrl} size={32} />
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-[12px] font-medium text-ink">
                {t('mentor', { name: course.teachers.map((x) => x.fullName).join(', ') })}
              </span>
              <span className="text-xs text-muted">
                {t('lessonsCount', { n: course.counts.lessons })}
                {course.counts.pdfs > 0 && ` · ${t('pdfCount', { n: course.counts.pdfs })}`}
              </span>
            </div>
          </div>
        )}
        <div className="flex-1" />
        {owned ? (
          <div className="flex flex-col gap-2">
            <ProgressBar percent={owned.percent} label={`${owned.done}/${owned.total}`} />
            <div className="text-[12px] font-semibold text-accent">
              {owned.ended
                ? t('accessEnded')
                : owned.percent >= 100
                  ? t('completed')
                  : `${t('continue')} →`}
            </div>
          </div>
        ) : studio ? (
          <div className="flex justify-between text-[12px] text-muted">
            <span>{t('studentsCount', { n: studio.students })}</span>
            <span>{studio.edited}</span>
          </div>
        ) : (
          <div className="mt-1 flex items-center justify-between gap-2 border-t border-line pt-3 dark:border-transparent dark:pt-1">
            <Price
              amount={course.price}
              className="font-[family-name:var(--font-heading)] text-lg font-bold"
            />
            {/* The whole card is the link; this is its visible call to action. */}
            <span
              aria-hidden
              className="flex items-center gap-1.5 rounded-full bg-cta px-4 py-2 text-[12px] font-semibold text-white dark:shadow-[0_0_22px_rgb(25_201_143/0.28)]"
            >
              {t('enroll')}
              <Icon name="arrow" size={15} />
            </span>
          </div>
        )}
      </div>
    </article>
  )
}

/** Prototype `popCard` (home): light = text beside the art; dark = art on top. Facts come from the course counts. */
export function PopularCard({ course }: { course: CourseSummary }) {
  const t = useTranslations('common')
  const facts = [
    t('classesCount', { n: course.counts.lessons }),
    course.counts.pdfs > 0 && t('pdfCount', { n: course.counts.pdfs }),
    course.counts.quizzes > 0 && t('quizCount', { n: course.counts.quizzes }),
  ].filter(Boolean) as string[]
  const title = (
    <h3 className="text-[15.5px] leading-snug">
      <Link
        href={`/courses/${course.slug}`}
        className="after:absolute after:inset-0 after:rounded-[18px]"
      >
        {course.title}
      </Link>
    </h3>
  )
  return (
    <article className="relative flex h-full w-full min-w-0 flex-col gap-3 glass p-[18px] lift hover:bg-glass-hover dark:p-3">
      <Thumb course={course} />
      <div className="flex items-start gap-3 dark:px-1">
        <div className="flex min-w-0 flex-1 flex-col gap-[7px]">
          {title}
          {course.subtitle && (
            <p className="hidden text-xs text-muted dark:block">{course.subtitle}</p>
          )}
          <div className="flex items-center gap-2 text-sm font-semibold dark:hidden">
            <span className="size-[7px] rounded-full bg-ink" aria-hidden />
            <Price amount={course.price} />
          </div>
          <ul className="flex flex-col gap-1 text-[11.5px] text-body dark:hidden">
            {facts.map((x) => (
              <li key={x} className="flex items-center gap-1.5">
                <Icon name="check" size={13} className="text-[#059669]" />
                {x}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex-1" />
      <span
        aria-hidden
        className="flex items-center justify-center gap-2 rounded-[10px] bg-cta px-5 py-3 text-sm font-semibold text-white dark:hidden"
      >
        {t('enrollNow')}
        <Icon name="arrow" size={16} />
      </span>
      <div className="hidden items-center justify-between gap-2 px-1 pb-1 dark:flex">
        <Price
          amount={course.price}
          className="rounded-lg border border-glass-edge bg-chip px-2.5 py-1 text-xs font-semibold"
        />
        <span
          aria-hidden
          className="flex items-center gap-1.5 rounded-full bg-cta px-3.5 py-2 text-[12px] font-semibold text-white shadow-[0_0_22px_rgb(25_201_143/0.28)]"
        >
          {t('enrollNow')}
          <Icon name="arrow" size={15} />
        </span>
      </div>
    </article>
  )
}

/** Responsive grid: 1 / 2 / n columns (prototype `grid`). */
export function CardGrid({ children, cols = 3 }: { children: React.ReactNode; cols?: 3 | 4 }) {
  return (
    <div
      className={`grid grid-cols-1 gap-5 sm:grid-cols-2 ${cols === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}
    >
      {children}
    </div>
  )
}
