import { useTranslations } from 'next-intl'
import type { Review } from '@/lib/api/endpoints/community'
import type { CourseDetail, CourseSummary, OutlineNode } from '@/lib/api/types'
import { Link } from '@/i18n/navigation'
import { Avatar, StatusBadge, Tag } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { Breadcrumb } from '@/components/kit/breadcrumb'
import { CardGrid, CourseCard, Hashtags } from '@/components/kit/course-bits'
import { flatItems, OutlineTree } from '@/components/kit/outline-tree'
import { RichText } from '@/components/kit/rich-text'
import { Faq } from '@/components/kit/sections'
import { ReviewCard, Stars } from '@/features/reviews/review-card'
import { TrackEvent } from '@/features/catalog/track-event'
import { BuyBox, MobileBuyBar, PreviewBanner } from './buy-box'

/** W1-04 body. Pure (no data fetching): rendered on the server for visitors and in the browser for owners. */
export function CourseView({
  course,
  outline,
  reviews = [],
  related = [],
}: {
  course: CourseDetail
  outline: OutlineNode[]
  reviews?: Review[]
  related?: CourseSummary[]
}) {
  const t = useTranslations('course')
  const c = useTranslations('common')
  const h = useTranslations('home')
  const firstFree = flatItems(outline).find((n) => n.isFreePreview)
  const counts: [string, number][] = [
    [t('chapters'), course.counts.chapters],
    [t('lessons'), course.counts.lessons],
    [t('videos'), course.counts.videos],
    [t('pdfs'), course.counts.pdfs],
    [t('quizzes'), course.counts.quizzes],
  ]
  return (
    <>
      <TrackEvent name="course_view" courseId={course.id} />
      <PreviewBanner course={course} />
      <div className="mx-auto grid w-full max-w-[1120px] grid-cols-1 items-start gap-7 px-4 py-5 sm:px-8 sm:py-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Breadcrumb
            items={[{ href: '/courses', label: t('courses') }, { label: course.title }]}
          />
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[28px] sm:text-[40px]">{course.title}</h1>
              {course.status !== 'PUBLISHED' && <StatusBadge status={course.status} />}
            </div>
            {course.subtitle && <p className="text-[16px] text-body">{course.subtitle}</p>}
            <Hashtags tags={course.hashtags} />
            <div className="flex flex-wrap items-center gap-2.5">
              {course.teachers.map((x) => (
                <Link
                  key={x.id}
                  href={`/teachers/${x.id}`}
                  className="flex items-center gap-2 text-sm font-semibold hover:text-cta"
                >
                  <Avatar name={x.fullName} url={x.avatarUrl} size={30} />
                  {x.fullName}
                </Link>
              ))}
              <Tag color="bg-glow/65">{c(`languageName.${course.language}`)}</Tag>
              {course.rating && (
                <a href="#reviews" className="flex items-center gap-1.5 text-xs text-body">
                  <Stars
                    value={course.rating.average}
                    label={t('ratingLabel', { n: course.rating.average })}
                  />
                  {t('ratingShort', { average: course.rating.average, count: course.rating.count })}
                </a>
              )}
            </div>
          </div>
          <PreviewFrame course={course} firstFree={firstFree} />
          <section className="flex flex-col gap-1.5 glass p-2.5">
            <div className="px-2.5 pt-2 pb-1.5">
              <h2 className="text-[17px]">{t('outline')}</h2>
              <p className="text-[12px] text-muted">{t('outlineHint')}</p>
            </div>
            {outline.length ? (
              <OutlineTree nodes={outline} mode="public" slug={course.slug} />
            ) : (
              <p className="px-2.5 pb-2 text-sm">{t('outlineEmpty')}</p>
            )}
          </section>
          <section className="flex flex-col gap-2.5 glass p-[22px]">
            <h2 className="text-[17px]">{t('includes')}</h2>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {counts.map(([label, n]) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="text-2xl font-bold">{n}</dd>
                </div>
              ))}
            </dl>
          </section>
          {course.overview && (
            <section className="flex flex-col gap-2">
              <h2 className="text-lg sm:text-[20px]">{t('overview')}</h2>
              <RichText doc={course.overview} />
            </section>
          )}
          <section className="flex flex-col gap-3">
            <h2 className="text-[17px]">{t('teachers')}</h2>
            {course.teachers.map((x) => (
              <Link
                key={x.id}
                href={`/teachers/${x.id}`}
                className="flex items-start gap-4 glass p-[22px] lift"
              >
                <Avatar name={x.fullName} url={x.avatarUrl} size={64} />
                <div className="flex flex-col gap-1">
                  <b className="font-semibold">{x.fullName}</b>
                  {x.headline && <p className="text-[12px] text-muted">{x.headline}</p>}
                </div>
              </Link>
            ))}
          </section>
          <section id="reviews" className="flex scroll-mt-20 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-[17px]">{t('reviews')}</h2>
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
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {reviews.map((r) => (
                  <ReviewCard key={r.id} review={r} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">{t('noReviews')}</p>
            )}
          </section>
          <Faq
            items={[
              [h('faq1'), h('faq1Body')],
              [h('faq2'), h('faq2Body')],
              [h('faq4'), h('faq4Body')],
            ]}
          />
          {related.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-[17px]">{t('related')}</h2>
              <CardGrid>
                {related.map((r) => (
                  <CourseCard key={r.id} course={r} />
                ))}
              </CardGrid>
            </section>
          )}
        </div>
        <aside
          className="sticky top-24 hidden animate-fade-in flex-col gap-3.5 glass bg-white/80! p-6 lg:mt-[150px] lg:flex"
          aria-label={t('buyBox')}
        >
          <BuyBox course={course} outline={outline} />
        </aside>
      </div>
      <MobileBuyBar course={course} />
    </>
  )
}

/** Prototype `PlayerC` on the course page: a video frame (course cover, else the board art); play opens the first free preview. */
function PreviewFrame({
  course,
  firstFree,
}: {
  course: CourseDetail
  firstFree?: { id: string; title: string }
}) {
  const t = useTranslations('outline')
  return (
    <div className="glass p-3 dark:overflow-hidden dark:p-0">
      <div className="relative aspect-video overflow-hidden rounded-xl bg-[#0b1110] dark:rounded-none">
        {/* eslint-disable @next/next/no-img-element -- API image redirect (D-043) and static art */}
        {course.thumbnailUrl ? (
          <img src={course.thumbnailUrl} alt="" className="size-full object-cover" />
        ) : (
          <>
            <img
              src="/art/preview-light.jpg"
              alt=""
              className="size-full object-cover dark:hidden"
            />
            <img
              src="/art/preview-dark.jpg"
              alt=""
              className="hidden size-full object-cover dark:block"
            />
          </>
        )}
        {/* eslint-enable @next/next/no-img-element */}
        {firstFree && (
          <>
            <span className="absolute bottom-4 left-4 inline-flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-[10px] bg-[rgb(15_23_42/0.55)] px-3 py-[7px] text-[12.5px] font-medium text-[#fff] backdrop-blur-md dark:bg-transparent dark:font-semibold">
              <Icon name="video" size={15} className="dark:hidden" />
              <span className="truncate">{t('previewOf', { title: firstFree.title })}</span>
            </span>
            <Link
              href={`/courses/${course.slug}/preview/${firstFree.id}`}
              aria-label={t('preview')}
              className="absolute top-1/2 left-1/2 -mt-[38px] -ml-[38px] flex size-[76px] items-center justify-center rounded-full border border-[rgb(255_255_255/0.6)] bg-[rgb(255_255_255/0.3)] text-[#fff] shadow-[0_10px_30px_rgb(15_23_42/0.35)] backdrop-blur-md transition-transform duration-300 ease-out-soft hover:scale-105 active:scale-95 dark:border-0 dark:bg-[#19c98f] dark:text-[#03140d] dark:shadow-[0_0_0_10px_rgb(25_201_143/0.18),0_0_40px_rgb(25_201_143/0.6)]"
            >
              <Icon name="play" size={30} />
            </Link>
          </>
        )}
      </div>
    </div>
  )
}
