import { useTranslations } from 'next-intl'
import type { CourseSummary } from '@/lib/api/types'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Avatar, ProgressBar, StatusBadge, Tag } from '@/components/ui/display'
import { Icon, type IconName } from '@/components/ui/icon'

// Course kit (prototype `thumb`, `courseCard`, price). No hooks besides i18n/format: usable on server and client.

/** Prototype `mark`: the gradient “S” stroke. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0">
      <defs>
        <linearGradient id="sk-logo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7dd3fc" />
          <stop offset="1" stopColor="#2563eb" />
        </linearGradient>
      </defs>
      <path
        d="M23 8.5c-1.6-1.7-4-2.7-6.8-2.7-4.2 0-7.2 2.3-7.2 5.6 0 3.4 2.8 4.6 6.6 5.4 3.4.7 4.9 1.4 4.9 3.1 0 1.8-1.9 3-4.6 3-2.6 0-4.7-1-6.2-2.8"
        fill="none"
        stroke="url(#sk-logo)"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function Logo() {
  const t = useTranslations('common')
  return (
    <Link href="/" className="flex shrink-0 items-center gap-1.5" aria-label={t('home')}>
      <LogoMark />
      <span className="text-[21px] font-bold tracking-[-.03em]">{t('brand')}</span>
    </Link>
  )
}

/** Prototype `thumb`: the course image, or a sky gradient with a dotted grid and the first letter. */
export function Thumb({
  course,
  height = 124,
  showLanguage = true,
  className,
}: {
  course: Pick<CourseSummary, 'id' | 'title' | 'language' | 'thumbnailUrl'>
  height?: number | string
  showLanguage?: boolean
  className?: string
}) {
  const t = useTranslations('common')
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-[14px] border border-white/80 bg-[linear-gradient(160deg,#e0f2fe_0%,#bae6fd_100%)] ${className ?? ''}`}
      style={{ height }}
    >
      {course.thumbnailUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- API image redirect (D-043)
        <img src={course.thumbnailUrl} alt="" className="size-full object-cover" />
      ) : (
        <>
          <div className="absolute inset-0 bg-[radial-gradient(rgb(255_255_255/.7)_1px,transparent_1px)] bg-[length:14px_14px] opacity-60" />
          <div
            aria-hidden
            className="absolute inset-0 flex items-center justify-center font-bold text-cta/85"
            style={{ fontSize: typeof height === 'number' ? height * 0.5 : 64 }}
          >
            {[...course.title][0]}
          </div>
        </>
      )}
      {showLanguage && (
        <span className="absolute top-2.5 right-2.5 rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold text-ink backdrop-blur-md">
          {t(`languageShort.${course.language}`)}
        </span>
      )}
    </div>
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
      <span className="truncate text-[13px] text-muted">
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
  const target = href ?? `/courses/${course.slug}`
  return (
    <article className="relative flex w-full min-w-0 flex-col glass p-3 lift hover:bg-white/80">
      <Thumb course={course} showLanguage={false} />
      <div className="flex flex-1 flex-col gap-2 px-1.5 pt-3.5 pb-1.5">
        <div className="flex flex-wrap gap-1.5">
          <Tag>{t(`languageName.${course.language}`)}</Tag>
          {studio && <StatusBadge status={studio.status} />}
          {owned?.ended && <StatusBadge status="REVOKED" />}
        </div>
        <h3 className="text-base leading-snug font-semibold tracking-normal">
          <Link href={target} className="after:absolute after:inset-0 after:rounded-[18px]">
            {course.title}
          </Link>
        </h3>
        <TeacherLine teachers={course.teachers} />
        <div className="flex-1" />
        {owned ? (
          <div className="flex flex-col gap-2">
            <ProgressBar percent={owned.percent} label={`${owned.done}/${owned.total}`} />
            <div className="text-[13px] font-semibold text-cta">
              {owned.ended
                ? t('accessEnded')
                : owned.percent >= 100
                  ? t('completed')
                  : `${t('continue')} →`}
            </div>
          </div>
        ) : studio ? (
          <div className="flex justify-between text-[13px] text-muted">
            <span>{t('studentsCount', { n: studio.students })}</span>
            <span>{studio.edited}</span>
          </div>
        ) : (
          <div className="mt-1 flex items-center justify-between gap-2">
            <Price amount={course.price} className="text-[17px] font-bold" />
            {/* The whole card is the link; this is its visible call to action. */}
            <span
              aria-hidden
              className="rounded-full bg-cta px-[18px] py-2 text-[13px] font-semibold text-white"
            >
              {t('enroll')}
            </span>
          </div>
        )}
      </div>
    </article>
  )
}

/** Prototype `popCard` (home “Popular courses”): title, price, facts with icons, full-width Enroll. */
export function PopularCard({ course }: { course: CourseSummary }) {
  const t = useTranslations('common')
  const facts: [IconName, string][] = [
    ['file', t('lessonsCount', { n: course.counts.lessons })],
    ['globe', t('taughtIn', { language: t(`languageName.${course.language}`) })],
    ['user', course.teachers.map((x) => x.fullName).join(', ')],
  ]
  return (
    <article className="relative flex h-full w-full min-w-0 flex-col gap-2.5 glass p-5 lift hover:bg-white/80">
      <h3 className="text-lg leading-snug">
        <Link
          href={`/courses/${course.slug}`}
          className="after:absolute after:inset-0 after:rounded-[18px]"
        >
          {course.title}
        </Link>
      </h3>
      <Price amount={course.price} className="text-[15px] font-semibold" />
      <ul className="flex flex-col gap-1.5 text-[13px] text-body">
        {facts.map(([icon, text]) => (
          <li key={icon} className="flex items-center gap-2">
            <Icon name={icon} size={14} className="text-muted" />
            <span className="truncate">{text}</span>
          </li>
        ))}
      </ul>
      <div className="flex-1" />
      <span
        aria-hidden
        className="flex items-center justify-center gap-2 rounded-[10px] bg-cta px-5 py-3 text-sm font-semibold text-white"
      >
        {t('enroll')}
        <Icon name="arrow" size={16} />
      </span>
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
