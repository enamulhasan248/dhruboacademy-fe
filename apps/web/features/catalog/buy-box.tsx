'use client'

import { useTranslations } from 'next-intl'
import type { CourseDetail, OutlineNode } from '@/lib/api/types'
import { courseRole } from '@/lib/auth/permissions'
import { useSession } from '@/lib/auth/session'
import { ButtonLink, TextLink } from '@/components/ui/button'
import { Banner, Label, ProgressBar } from '@/components/ui/display'
import { Icon, type IconName } from '@/components/ui/icon'
import { Price } from '@/components/kit/course-bits'
import { flatItems } from '@/components/kit/outline-tree'
import { useOwned } from './use-owned'

function useVariant(course: CourseDetail) {
  const { user, status } = useSession()
  const enrollment = useOwned().get(course.id)
  const role = courseRole(user, course.id)
  if (enrollment?.status === 'ACTIVE') return { kind: 'enrolled' as const, enrollment }
  if (role) return { kind: 'teacher' as const }
  if (course.status !== 'PUBLISHED') return { kind: 'unavailable' as const }
  return { kind: 'buy' as const, anonymous: status !== 'authenticated' }
}

const checkoutHref = (slug: string, anonymous: boolean, coupon?: boolean) => {
  const target = `/checkout/${slug}${coupon ? '?coupon=1' : ''}`
  return anonymous ? { pathname: '/login', query: { returnTo: target } } : target
}

/** W1-04 price block: visitor / student / enrolled / own-course / not-on-sale variants. */
export function BuyBox({ course, outline }: { course: CourseDetail; outline: OutlineNode[] }) {
  const t = useTranslations('course')
  const c = useTranslations('common')
  const h = useTranslations('home')
  const v = useVariant(course)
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
  if (v.kind === 'teacher')
    return (
      <div className="flex flex-col gap-2.5">
        <Price amount={course.price} className="text-3xl font-bold" />
        <p className="text-[13px] text-muted">{t('ownCourse')}</p>
        <ButtonLink full href={`/studio/courses/${course.id}`}>
          {t('openStudio')}
        </ButtonLink>
      </div>
    )
  if (v.kind === 'unavailable') return <Banner tone="warning">{t('notOnSale')}</Banner>
  const free = !Number(course.price)
  const firstFree = flatItems(outline).find((n) => n.isFreePreview)?.id
  const features: [IconName, string][] = [
    ['check', t('lifetime')],
    ['book', c('lessonsCount', { n: course.counts.lessons })],
    ['lock', h('trust1Body')],
    ['back', t('refundBody')],
  ]
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-col items-stretch gap-3 text-center">
        <span className="text-sm text-body">{t('pricing')}</span>
        <Price amount={course.price} className="text-[32px] font-bold tracking-tight" />
        <ButtonLink
          variant="primary"
          full
          trailing="arrow"
          href={checkoutHref(course.slug, v.anonymous)}
          className="py-[13px]"
        >
          {free ? t('enrollFree') : t('buyNow')}
        </ButtonLink>
        {firstFree && (
          <ButtonLink full href={`/courses/${course.slug}/preview/${firstFree}`}>
            {t('tryPreview')}
          </ButtonLink>
        )}
        {!free && (
          <TextLink href={checkoutHref(course.slug, v.anonymous, true)} className="text-[13px]">
            {t('haveCoupon')}
          </TextLink>
        )}
      </div>
      <div className="h-px bg-line" />
      <ul className="flex flex-col gap-2.5">
        {features.map(([icon, text]) => (
          <li key={icon} className="flex items-center gap-2.5 text-[13px] text-body">
            <Icon name={icon} size={16} className="text-ink" />
            {text}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Sticky bottom bar on phone and tablet. */
export function MobileBuyBar({ course }: { course: CourseDetail }) {
  const t = useTranslations('course')
  const v = useVariant(course)
  if (v.kind === 'teacher') return null
  return (
    <div className="sticky bottom-3 z-20 mx-3 mb-3 flex items-center justify-between gap-3 glass bg-white/88! px-3.5 py-2.5 lg:hidden">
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
          <ButtonLink variant="primary" href={checkoutHref(course.slug, v.anonymous)}>
            {Number(course.price) ? t('buyNow') : t('enrollFree')}
          </ButtonLink>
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
  if (!user || (!isAdmin && !courseRole(user, course.id))) return null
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
