import { useTranslations } from 'next-intl'
import type { Review } from '@/lib/api/endpoints/community'
import type { CourseDetail, CourseFaq, CourseSummary, OutlineNode } from '@/lib/api/types'
import { formatDuration } from '@/lib/format'
import { Link } from '@/i18n/navigation'
import { Avatar, StatusBadge } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { Breadcrumb } from '@/components/kit/breadcrumb'
import { CardGrid, CourseCard, Hashtags, Thumb } from '@/components/kit/course-bits'
import { flatItems } from '@/components/kit/outline-tree'
import { groundOf } from '@/components/kit/subject-art'
import { RichText } from '@/components/kit/rich-text'
import { Faq } from '@/components/kit/sections'
import { ReviewCard, Stars } from '@/features/reviews/review-card'
import { TrackEvent } from '@/features/catalog/track-event'
import { PixelEvent } from '@/components/meta-pixel'
import { coursePixel } from '@/lib/meta-pixel'
import { BuyBox, MobileBuyBar, PreviewBanner } from './buy-box'
import { Curriculum } from './curriculum'

const H2 = 'text-3xl sm:text-5xl'

/** The course's own questions, then the home page's; a question asked twice keeps its first answer. */
function questionsOf(own: CourseFaq[], home: CourseFaq[]) {
  const key = (x: CourseFaq) => x.q.trim().toLowerCase()
  const all = [...own, ...home]
  return all.filter((x, i) => all.findIndex((y) => key(y) === key(x)) === i)
}

/** W1-04 body. Pure (no data fetching): rendered on the server for visitors and in the browser for owners. */
export function CourseView({
  course,
  outline,
  reviews = [],
  related = [],
  faq,
}: {
  course: CourseDetail
  outline: OutlineNode[]
  reviews?: Review[]
  related?: CourseSummary[]
  /** The home page's questions. */
  faq: CourseFaq[]
}) {
  const t = useTranslations('course')
  const c = useTranslations('common')
  const h = useTranslations('home')
  const firstFree = flatItems(outline).find((n) => n.isFreePreview)
  const questions = questionsOf(course.faq, faq)
  return (
    <>
      <TrackEvent name="course_view" courseId={course.id} />
      <PixelEvent name="ViewContent" params={coursePixel(course)} />
      <PreviewBanner course={course} />
      <div className="mx-auto flex w-full max-w-page flex-col gap-10 px-5 py-5 sm:py-8">
        <div className="page-head flex flex-col gap-6">
          <Breadcrumb
            items={[{ href: '/courses', label: t('courses') }, { label: course.title }]}
          />
          <div className="flex flex-col items-center gap-5 pb-2 text-center">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <h1 className="page-title">{course.title}</h1>
              {course.status !== 'PUBLISHED' && <StatusBadge status={course.status} />}
            </div>
            {course.subtitle && (
              <p className="clear max-w-[56ch] text-lg text-balance text-body sm:text-xl">
                {course.subtitle}
              </p>
            )}
            <Hashtags tags={course.hashtags} className="justify-center" />
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-base">
              {course.teachers.map((x) => (
                <Link
                  key={x.id}
                  href={`/teachers/${x.id}`}
                  className="flex items-center gap-2.5 font-semibold hover:text-cta"
                >
                  <Avatar name={x.fullName} url={x.avatarUrl} size={36} />
                  {x.fullName}
                </Link>
              ))}
              <span className="text-body">{c(`languageName.${course.language}`)}</span>
              {course.offlineStudents > 0 && (
                <span className="text-body">{t('offline', { n: course.offlineStudents })}</span>
              )}
              {course.rating && (
                <a href="#reviews" className="flex items-center gap-2 text-body">
                  <Stars
                    value={course.rating.average}
                    label={t('ratingLabel', { n: course.rating.average })}
                  />
                  {t('ratingShort', { average: course.rating.average, count: course.rating.count })}
                </a>
              )}
            </div>
          </div>
        </div>
        {/* Phones read top to bottom: preview, what you get, curriculum. Desktop: the buy card starts level with the preview. */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-x-10">
          <PreviewFrame course={course} firstFree={firstFree} />
          {/* On the subject's own colour, so the price and the button are what stands out on the page. */}
          <aside
            data-theme="paper"
            style={{ background: groundOf(course) }}
            className="flex flex-col rounded-glass p-6 sm:p-8 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1"
            aria-label={t('buyBox')}
          >
            <BuyBox course={course} outline={outline} />
          </aside>
          <div className="flex min-w-0 flex-col gap-16 pt-6">
            <Curriculum course={course} outline={outline} />
            {course.overview && (
              <section className="flex max-w-[68ch] flex-col gap-5 text-lg">
                <h2 className={H2}>{t('overview')}</h2>
                <RichText doc={course.overview} />
              </section>
            )}
            <section className="flex flex-col gap-5">
              <h2 className={H2}>{t('teachers')}</h2>
              {course.teachers.map((x) => (
                <Link
                  key={x.id}
                  href={`/teachers/${x.id}`}
                  className="flex items-center gap-5 underline-offset-4 hover:underline"
                >
                  <Avatar name={x.fullName} url={x.avatarUrl} size={88} />
                  <div className="flex flex-col gap-1">
                    <b className="text-2xl font-semibold">{x.fullName}</b>
                    {x.headline && <p className="text-base text-body">{x.headline}</p>}
                  </div>
                </Link>
              ))}
            </section>
            <section id="reviews" className="flex scroll-mt-24 flex-col gap-5">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className={H2}>{t('reviews')}</h2>
                {course.rating && (
                  <>
                    <Stars
                      value={course.rating.average}
                      label={t('ratingLabel', { n: course.rating.average })}
                    />
                    <b>
                      {t('ratingShort', {
                        average: course.rating.average,
                        count: course.rating.count,
                      })}
                    </b>
                  </>
                )}
              </div>
              {reviews.length ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {reviews.map((r) => (
                    <ReviewCard key={r.id} review={r} />
                  ))}
                </div>
              ) : (
                <p className="text-lg text-body">{t('noReviews')}</p>
              )}
            </section>
            {questions.length > 0 && (
              <section className="flex flex-col gap-5">
                <h2 className={H2}>{h('faqTitle')}</h2>
                <Faq items={questions.map((x) => [x.q, x.a])} />
              </section>
            )}
          </div>
        </div>
        {related.length > 0 && (
          <section className="flex flex-col gap-7 pt-10">
            <h2 className={H2}>{t('related')}</h2>
            <CardGrid>
              {related.map((r) => (
                <CourseCard key={r.id} course={r} />
              ))}
            </CardGrid>
          </section>
        )}
      </div>
      <MobileBuyBar course={course} />
    </>
  )
}

/** The course picture as a video still; play opens the first free lesson. */
function PreviewFrame({ course, firstFree }: { course: CourseDetail; firstFree?: OutlineNode }) {
  const t = useTranslations('outline')
  if (!firstFree) return <Thumb course={course} />
  return (
    <div className="course group relative">
      <Thumb course={course} />
      <Link
        href={`/courses/${course.slug}/preview/${firstFree.id}`}
        aria-label={t('preview')}
        className="absolute inset-0 flex items-end rounded-glass p-4 sm:p-6"
      >
        <span className="flex max-w-full items-center gap-4 rounded-full bg-bg py-2 pr-6 pl-2 text-ink">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-cta text-white transition-transform duration-300 ease-out-soft group-hover:scale-110 sm:size-16">
            <Icon name="play" size={26} />
          </span>
          <span className="flex min-w-0 flex-col text-left">
            <span className="truncate text-base font-semibold sm:text-lg">
              {t('previewOf', { title: firstFree.title })}
            </span>
            {firstFree.durationSeconds != null && (
              <span className="text-base text-body tabular-nums">
                {formatDuration(firstFree.durationSeconds)}
              </span>
            )}
          </span>
        </span>
      </Link>
    </div>
  )
}
