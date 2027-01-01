'use client'

import { useFormatter, useTranslations } from 'next-intl'
import type { CourseDetail, OutlineNode } from '@/lib/api/types'
import { canAccess, canPreview, courseRole, isStaff } from '@/lib/auth/permissions'
import { useSession } from '@/lib/auth/session'
import { METHOD_NAMES, useFacts } from '@/lib/facts'
import { ButtonLink, TextLink } from '@/components/ui/button'
import { Banner, Label, ProgressBar } from '@/components/ui/display'
import { Icon } from '@/components/ui/icon'
import { Price } from '@/components/kit/course-bits'
import { flatItems } from '@/components/kit/outline-tree'
import { useInReview } from '@/features/checkout/in-review'
import { useOwned } from './use-owned'

function useVariant(course: CourseDetail) {
  const { user, status } = useSession()
  const enrollment = useOwned().get(course.id)
  const waiting = useInReview().find((o) => o.courseId === course.id)
  if (isStaff(user))
    return {
      kind: 'staff' as const,
      opens: canPreview(user, course.id),
      teaches: !!courseRole(user, course.id) && canAccess(user, 'studio'),
    }
  if (enrollment?.status === 'ACTIVE') return { kind: 'enrolled' as const, enrollment }
  if (!waiting && course.status !== 'PUBLISHED') return { kind: 'unavailable' as const }
  return { kind: 'buy' as const, anonymous: status !== 'authenticated', waiting }
}

const checkoutHref = (slug: string, anonymous: boolean, coupon?: boolean) => {
  const target = `/checkout/${slug}${coupon ? '?coupon=1' : ''}`
  return anonymous ? { pathname: '/login', query: { returnTo: target } } : target
}

/** W1-04 price block: visitor / student / enrolled / staff / not-on-sale variants. */
export function BuyBox({ course, outline }: { course: CourseDetail; outline: OutlineNode[] }) {
  const t = useTranslations('course')
  const c = useTranslations('common')
  const k = useTranslations('checkout')
  const format = useFormatter()
  const facts = useFacts()
  const v = useVariant(course)
  const firstFree = flatItems(outline).find((n) => n.isFreePreview)?.id
  if (v.kind === 'enrolled') {
    const e = v.enrollment
    const first = flatItems(outline)[0]?.id
    const resume = e.lastNodeId ?? first
    return (
      <div className="flex flex-col gap-3">
        <Label>{t('yourProgress')}</Label>
        <ProgressBar percent={e.progressPercent} label={`${e.lessonsDone}/${e.lessonsTotal}`} />
        {resume && (
          <ButtonLink
            variant="primary"
            full
            trailing="arrow"
            href={`/learn/${course.slug}/${resume}`}
          >
            {t('resume')}
          </ButtonLink>
        )}
        <ButtonLink full href={`/learn/${course.slug}`}>
          {t('goToCourse')}
        </ButtonLink>
      </div>
    )
  }
  // Teachers and admins look at the course; they never buy it (D-055).
  if (v.kind === 'staff')
    return (
      <div className="flex flex-col gap-2.5">
        <Price amount={course.price} className="text-3xl font-bold" />
        <p className="text-base">{t('staffNote')}</p>
        {v.opens ? (
          <ButtonLink variant="primary" full trailing="arrow" href={`/learn/${course.slug}`}>
            {t('viewCourse')}
          </ButtonLink>
        ) : (
          firstFree && (
            <ButtonLink full href={`/courses/${course.slug}/preview/${firstFree}`}>
              {t('tryPreview')}
            </ButtonLink>
          )
        )}
        {v.teaches && (
          <ButtonLink full href={`/studio/courses/${course.id}`}>
            {t('openStudio')}
          </ButtonLink>
        )}
      </div>
    )
  if (v.kind === 'unavailable') return <p className="text-xl font-semibold">{t('notOnSale')}</p>
  const free = !Number(course.price)
  const { lessons, pdfs, quizzes } = course.counts
  const includes = [
    lessons > 0 && c('lessonsCount', { n: lessons }),
    pdfs > 0 && c('pdfCount', { n: pdfs }),
    quizzes > 0 && c('quizCount', { n: quizzes }),
    ...course.includes,
    !free && !!facts?.refundDays && t('refund', { days: facts.refundDays }),
    !free &&
      !v.waiting &&
      !!facts?.methods.length &&
      t('payIn', { methods: format.list(facts.methods.map((m) => METHOD_NAMES[m])) }),
  ].filter((x) => x !== false)
  return (
    <div className="flex flex-col gap-4">
      {/* Phones: the sticky bar already carries the price and the buy button. */}
      <Price
        amount={course.price}
        className="text-6xl leading-none font-bold tracking-[-.03em] max-lg:hidden"
      />
      <div className="flex flex-col gap-2.5">
        {v.waiting ? (
          <>
            <p role="status" className="text-lg font-semibold">
              {k('underReview', { no: v.waiting.orderNo })}
            </p>
            <ButtonLink variant="primary" full href={`/account/orders/${v.waiting.id}`}>
              {k('seeStatus')}
            </ButtonLink>
          </>
        ) : (
          <ButtonLink
            variant="primary"
            full
            trailing="arrow"
            href={checkoutHref(course.slug, v.anonymous)}
            className="py-4 text-lg max-lg:hidden"
          >
            {free ? t('enrollFree') : t('buyNow')}
          </ButtonLink>
        )}
        {firstFree && (
          <ButtonLink full href={`/courses/${course.slug}/preview/${firstFree}`}>
            {t('tryPreview')}
          </ButtonLink>
        )}
        {!free && !v.waiting && (
          <TextLink
            href={checkoutHref(course.slug, v.anonymous, true)}
            className="self-center py-1 text-base underline underline-offset-4"
          >
            {t('haveCoupon')}
          </TextLink>
        )}
      </div>
      <div className="flex flex-col gap-3 border-t border-line pt-4">
        <h2 className="text-xl">{t('includes')}</h2>
        <ul className="grid gap-2.5 sm:max-lg:grid-cols-2">
          {includes.map((text, i) => (
            <li key={i} className="flex items-start gap-2.5 text-base">
              <Icon name="check" size={18} className="mt-0.5" />
              {text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** Sticky bottom bar on phone and tablet. */
export function MobileBuyBar({ course }: { course: CourseDetail }) {
  const t = useTranslations('course')
  const k = useTranslations('checkout')
  const v = useVariant(course)
  if (v.kind === 'staff') return null
  return (
    <div className="sticky bottom-3 z-20 mx-3 mb-3 flex items-center justify-between gap-3 rounded-full bg-surface py-2 pr-2 pl-6 lg:hidden">
      {v.kind === 'enrolled' ? (
        <>
          <b className="text-xl">{t('percentDone', { n: v.enrollment.progressPercent })}</b>
          <ButtonLink
            variant="primary"
            href={`/learn/${course.slug}${v.enrollment.lastNodeId ? `/${v.enrollment.lastNodeId}` : ''}`}
          >
            {t('resume')}
          </ButtonLink>
        </>
      ) : v.kind === 'unavailable' ? (
        <b className="text-base">{t('notOnSale')}</b>
      ) : (
        <>
          <Price amount={course.price} className="text-xl font-bold" />
          {v.waiting ? (
            <ButtonLink variant="primary" href={`/account/orders/${v.waiting.id}`}>
              {k('seeStatus')}
            </ButtonLink>
          ) : (
            <ButtonLink variant="primary" href={checkoutHref(course.slug, v.anonymous)}>
              {Number(course.price) ? t('buyNow') : t('enrollFree')}
            </ButtonLink>
          )}
        </>
      )}
    </div>
  )
}

/** Brief §2.6 rule 3: teachers and admins looking at the public page see a way back to their own area. */
export function PreviewBanner({ course }: { course: Pick<CourseDetail, 'id'> }) {
  const t = useTranslations('preview')
  const { user } = useSession()
  const isAdmin = user?.role === 'PLATFORM_ADMIN'
  if (!canPreview(user, course.id)) return null
  return (
    <Banner
      tone="warning"
      actions={
        <ButtonLink
          size="sm"
          variant="dark"
          href={isAdmin ? `/admin/courses/${course.id}` : `/studio/courses/${course.id}`}
        >
          {isAdmin ? t('backAdmin') : t('backStudio')}
        </ButtonLink>
      }
    >
      {t('banner')}
    </Banner>
  )
}
