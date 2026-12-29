'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useParams, useSearchParams } from 'next/navigation'
import { useRef, useState } from 'react'
import { newIdempotencyKey } from '@/lib/api/client'
import { resendVerification } from '@/lib/api/endpoints/auth'
import { getCourse } from '@/lib/api/endpoints/catalog'
import {
  checkCoupon,
  createOrder,
  myOrders,
  paymentMethods,
  payOrder,
  type PaymentMethod,
  type Quote,
} from '@/lib/api/endpoints/commerce'
import { isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useSession } from '@/lib/auth/session'
import { useFormat } from '@/lib/format/use-format'
import { Link, useRouter } from '@/i18n/navigation'
import { Button, ButtonLink, TextLink } from '@/components/ui/button'
import { Banner, Card, Tag } from '@/components/ui/display'
import { Checkbox, inputClass } from '@/components/ui/form'
import { QueryView } from '@/components/ui/query-view'
import { TeacherLine, Thumb } from '@/components/kit/course-bits'
import { Section } from '@/components/kit/sections'
import { TrackEvent } from '@/features/catalog/track-event'
import { PixelEvent } from '@/components/meta-pixel'
import { coursePixel, pixelEvent } from '@/lib/meta-pixel'
import { useOwned } from '@/features/catalog/use-owned'
import type { CourseDetail } from '@/lib/api/types'
import { useMountTime } from '@/features/auth/countdown'

/** W1-18: summary, coupon, total in BDT, consent, one Pay button; every blocked state (Brief W1-18). */
export default function CheckoutPage() {
  const { slug } = useParams<{ slug: string }>()
  const q = useQuery({
    queryKey: ['catalog', 'course', slug, 'checkout'],
    queryFn: () => getCourse(slug),
  })
  return (
    <QueryView query={q}>
      {(course) => <Checkout course={course} reload={() => q.refetch()} />}
    </QueryView>
  )
}

function Checkout({ course, reload }: { course: CourseDetail; reload: () => void }) {
  const t = useTranslations('checkout')
  const now = useMountTime()
  const c = useTranslations('common')
  const f = useFormat()
  const errorMessage = useErrorMessage()
  const router = useRouter()
  const qc = useQueryClient()
  const { user } = useSession()
  const wantsCoupon = useSearchParams().get('coupon') === '1'
  const enrollment = useOwned().get(course.id)
  const pendingOrders = useQuery({
    queryKey: ['commerce', 'myOrders', { status: 'PENDING' }],
    queryFn: () => myOrders({ status: 'PENDING', pageSize: 50 }),
  })
  const pending = pendingOrders.data?.items.find(
    (o) => o.courseId === course.id && Date.parse(o.expiresAt) > now,
  )
  // Sent and waiting for an admin (manual bKash): the order stays open however long that takes.
  const underReview = pendingOrders.data?.items.find(
    (o) => o.courseId === course.id && o.paymentStatus === 'ON_HOLD',
  )
  const methods = useQuery({ queryKey: ['commerce', 'methods'], queryFn: paymentMethods })
  const choices: PaymentMethod[] = [
    ...(methods.data?.bkash ? (['BKASH'] as const) : []),
    ...(methods.data?.sslcommerz ? (['SSLCOMMERZ'] as const) : []),
  ]
  const [chosen, setChosen] = useState<PaymentMethod | null>(null)
  const method = chosen && choices.includes(chosen) ? chosen : choices[0]

  const [code, setCode] = useState('')
  const [quote, setQuote] = useState<Quote | null>(null)
  const [agree, setAgree] = useState(false)
  const [redirecting, setRedirecting] = useState(false)
  // One Idempotency-Key per user action, reused if the same action is retried (double click, network retry).
  const keys = useRef<{ order?: string; pay?: string }>({})

  const coupon = useMutation({
    mutationFn: () => checkCoupon(course.id, code.trim()),
    onSuccess: (r) => {
      setQuote(r)
      keys.current = {}
    },
  })
  const resend = useMutation({ mutationFn: resendVerification })
  const pay = useMutation({
    mutationFn: async () => {
      keys.current.order ??= newIdempotencyKey()
      const order = await createOrder(
        {
          courseId: course.id,
          expectedPrice: Number(course.price),
          couponCode: quote?.couponCode ?? undefined,
        },
        keys.current.order,
      )
      // Nothing to pay (free course or a full coupon): a Lead, with the id the server's copy has.
      if (order.status === 'PAID' && !Number(order.totalAmount))
        pixelEvent('Lead', coursePixel({ ...course, price: 0 }), `lead-${order.id}`)
      if (order.status === 'PAID' || order.payments.at(-1)?.status === 'ON_HOLD')
        return { done: order.id }
      if (method === 'BKASH') return { bkash: order.id }
      keys.current.pay ??= newIdempotencyKey()
      return { gatewayUrl: (await payOrder(order.id, keys.current.pay)).gatewayUrl }
    },
    onSuccess: (r) => {
      if ('done' in r) {
        qc.invalidateQueries({ queryKey: ['learning'] })
        router.push({ pathname: '/checkout/result', query: { order: r.done! } })
      } else if ('bkash' in r) {
        router.push({ pathname: '/checkout/bkash', query: { order: r.bkash! } })
      } else {
        setRedirecting(true) // W1-19, then the gateway's secure page
        window.location.assign(r.gatewayUrl!)
      }
    },
    onError: () => {
      keys.current = {}
    },
  })

  const total = quote ? quote.totalAmount : course.price
  const free = !Number(total)
  const errCode = isApiError(pay.error) ? pay.error.code : null
  const blocked: {
    tone: 'info' | 'error' | 'warning'
    text: string
    action?: React.ReactNode
  } | null =
    enrollment?.status === 'ACTIVE' || errCode === 'ALREADY_ENROLLED'
      ? {
          tone: 'info',
          text: t('owned'),
          action: (
            <ButtonLink size="sm" variant="dark" href={`/learn/${course.slug}`}>
              {t('goToCourse')}
            </ButtonLink>
          ),
        }
      : course.status !== 'PUBLISHED' || errCode === 'COURSE_NOT_PURCHASABLE'
        ? {
            tone: 'error',
            text: t('notOnSale'),
            action: (
              <ButtonLink size="sm" variant="dark" href="/courses">
                {t('backToCatalog')}
              </ButtonLink>
            ),
          }
        : !user?.emailVerifiedAt || errCode === 'EMAIL_NOT_VERIFIED'
          ? {
              tone: 'warning',
              text: resend.isSuccess ? t('verifySent') : t('verifyFirst'),
              action: (
                <Button
                  size="sm"
                  variant="dark"
                  pending={resend.isPending}
                  disabled={resend.isSuccess}
                  onClick={() => resend.mutate()}
                >
                  {t('resend')}
                </Button>
              ),
            }
          : errCode === 'PAYMENT_ATTEMPTS_EXCEEDED'
            ? { tone: 'error', text: errorMessage(pay.error) }
            : null

  if (redirecting) return <RedirectScreen />
  // Paid already: no price, no payment method, no pay button.
  if (underReview && enrollment?.status !== 'ACTIVE')
    return (
      <Section>
        <h1 className="page-title">{course.title}</h1>
        <Banner
          tone="info"
          actions={
            <ButtonLink
              size="sm"
              variant="dark"
              href={{ pathname: '/checkout/result', query: { order: underReview.id } }}
            >
              {t('seeStatus')}
            </ButtonLink>
          }
        >
          {t('underReview', { no: underReview.orderNo })}
        </Banner>
      </Section>
    )
  return (
    <Section>
      <TrackEvent name="checkout_start" courseId={course.id} />
      <PixelEvent name="InitiateCheckout" params={coursePixel(course)} />
      <nav aria-label={t('title')} className="flex gap-2 text-base text-muted">
        <Link href="/courses" className="hover:underline">
          {t('courses')}
        </Link>
        <span aria-hidden>/</span>
        <Link href={`/courses/${course.slug}`} className="hover:underline">
          {course.title}
        </Link>
        <span aria-hidden>/</span>
        <span className="font-bold text-ink">{t('title')}</span>
      </nav>
      <h1 className="page-title">{t('title')}</h1>
      {blocked && (
        <Banner tone={blocked.tone} actions={blocked.action}>
          {blocked.text}
        </Banner>
      )}
      {!blocked && errCode === 'PRICE_MISMATCH' && (
        <Banner
          tone="warning"
          actions={
            <Button
              size="sm"
              variant="dark"
              onClick={() => {
                pay.reset()
                setQuote(null)
                reload()
              }}
            >
              {t('reload')}
            </Button>
          }
        >
          {t('priceChanged')}
        </Banner>
      )}
      {!blocked && pending && !pay.isError && (
        <Banner tone="info">{t('pendingExists', { no: pending.orderNo })}</Banner>
      )}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
        <div className="course flex flex-col gap-5">
          <Thumb course={course} />
          <div className="flex flex-col gap-3">
            <h2 className="text-3xl">{course.title}</h2>
            <div className="flex flex-wrap items-center gap-2">
              <TeacherLine teachers={course.teachers} />
              <Tag>{c(`languageName.${course.language}`)}</Tag>
            </div>
          </div>
        </div>
        <Card className="sm:p-8!">
          {Number(course.price) > 0 && (
            <form
              className="flex flex-col gap-1.5"
              onSubmit={(e) => {
                e.preventDefault()
                if (quote) {
                  setQuote(null)
                  setCode('')
                  coupon.reset()
                  keys.current = {}
                } else if (code.trim()) coupon.mutate()
              }}
            >
              <label htmlFor="coupon" className="text-base font-bold">
                {t('coupon')}
              </label>
              <div className="flex gap-2">
                <input
                  id="coupon"
                  autoFocus={wantsCoupon}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  disabled={!!quote}
                  maxLength={40}
                  aria-invalid={coupon.isError || undefined}
                  className={`${inputClass(coupon.isError)} min-w-0 flex-1`}
                  placeholder={t('couponPlaceholder')}
                />
                <Button type="submit" size="sm" pending={coupon.isPending}>
                  {quote ? c('remove') : c('apply')}
                </Button>
              </div>
              {coupon.isError && (
                <p role="alert" className="text-base font-bold text-error">
                  {errorMessage(coupon.error)}
                </p>
              )}
              {quote && (
                <p className="text-base font-bold text-ok">
                  {t('couponApplied', { code: quote.couponCode ?? '' })}
                </p>
              )}
            </form>
          )}
          <dl className="flex flex-col gap-1.5 border-t border-line pt-4 text-lg">
            <div className="flex justify-between">
              <dt>{t('price')}</dt>
              <dd>{f.money(course.price)}</dd>
            </div>
            {quote && Number(quote.discountAmount) > 0 && (
              <div className="flex justify-between">
                <dt>{t('discount', { code: quote.couponCode ?? '' })}</dt>
                <dd>− {f.money(quote.discountAmount)}</dd>
              </div>
            )}
            <div className="flex justify-between pt-1 text-3xl font-bold">
              <dt>{t('total')}</dt>
              <dd>{f.money(total)}</dd>
            </div>
          </dl>
          {!free && choices.length > 0 && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-base font-bold">{t('payWith')}</legend>
              {choices.map((m) => (
                <Checkbox
                  key={m}
                  type="radio"
                  name="method"
                  checked={m === method}
                  onChange={() => setChosen(m)}
                  label={t(m === 'BKASH' ? 'methodBkash' : 'methodSslcommerz')}
                />
              ))}
            </fieldset>
          )}
          {!free && methods.isSuccess && !method && (
            <Banner tone="warning">{t('noMethods')}</Banner>
          )}
          {methods.isError && <Banner tone="error">{errorMessage(methods.error)}</Banner>}
          <Checkbox
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
            label={t.rich('consent', {
              terms: (x) => <TextLink href="/terms">{x}</TextLink>,
              refund: (x) => <TextLink href="/refund-policy">{x}</TextLink>,
            })}
          />
          {pay.isError && !blocked && errCode !== 'PRICE_MISMATCH' && (
            <Banner tone="error">{errorMessage(pay.error)}</Banner>
          )}
          <Button
            variant="primary"
            full
            trailing="arrow"
            disabled={!agree || !!blocked || pay.isSuccess || (!free && !method)}
            pending={pay.isPending}
            onClick={() => pay.mutate()}
          >
            {pay.isPending
              ? t('wait')
              : free
                ? t('enrollFree')
                : t(method === 'SSLCOMMERZ' ? 'pay' : 'payBkash')}
          </Button>
        </Card>
      </div>
      {!free && method && (
        <p className="text-base">{t(method === 'BKASH' ? 'noteBkash' : 'note')}</p>
      )}
    </Section>
  )
}

/** W1-19: shown while the browser moves to the gateway's secure page. */
function RedirectScreen() {
  const t = useTranslations('checkout')
  return (
    <div
      className="flex min-h-[520px] flex-col items-center justify-center gap-4 p-6 text-center"
      role="status"
    >
      <div
        className="size-14 animate-spin rounded-full border-[5px] border-surface border-t-cta"
        aria-hidden
      />
      <h1 className="text-xl">{t('redirecting')}</h1>
      <p className="text-base text-muted">{t('dontClose')}</p>
    </div>
  )
}
