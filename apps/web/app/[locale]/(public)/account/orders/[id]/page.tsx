'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useParams } from 'next/navigation'
import { getOrder } from '@/lib/api/endpoints/commerce'
import { useSession } from '@/lib/auth/session'
import { useFacts } from '@/lib/facts'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Button, ButtonLink } from '@/components/ui/button'
import { Banner, Card, Label, StatusBadge } from '@/components/ui/display'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { Logo } from '@/components/kit/course-bits'
import { useMountTime } from '@/features/auth/countdown'
import { inReview } from '@/features/checkout/outcome'

// The night sky's star trails round the logo, on the printed receipt: radius, length and start (of 100), colour.
// The inner ones stop above the order number.
const TRAILS = [
  [118, 13, 91, 'stroke-amber'],
  [156, 9, 95, 'stroke-azure'],
  [204, 7, 96, 'stroke-coral'],
  [262, 6, 97, 'stroke-cream'],
  [330, 4, 98, 'stroke-azure'],
  [410, 4, 97, 'stroke-amber'],
  [505, 5, 99, 'stroke-cream'],
  [560, 5, 97, 'stroke-azure'],
  [640, 4, 97, 'stroke-coral'],
  [700, 4, 96, 'stroke-cream'],
] as const

/** W1-17: totals, coupon, every payment attempt, refunds, receipt (print / save as PDF). */
export default function OrderPage() {
  const t = useTranslations('orders')
  const k = useTranslations('checkout')
  const now = useMountTime()
  const refundDays = useFacts()?.refundDays
  const c = useTranslations('common')
  const f = useFormat()
  const { id } = useParams<{ id: string }>()
  const { user } = useSession()
  const q = useQuery({ queryKey: ['commerce', 'order', id], queryFn: () => getOrder(id) })
  return (
    <QueryView query={q}>
      {(o) => {
        const checking = inReview(o.status, o.payments.at(-1)?.status) // nothing to pay
        const live = o.status === 'PENDING' && !checking && Date.parse(o.expiresAt) > now
        return (
          <div className="flex flex-col gap-5 print:px-6 print:[print-color-adjust:exact]">
            <nav aria-label={t('title')} className="flex gap-1.5 text-xs text-muted print:hidden">
              <Link href="/account/orders" className="hover:underline">
                {t('title')}
              </Link>
              <span aria-hidden>/</span>
              <span className="font-bold text-ink">{o.orderNo}</span>
            </nav>
            {/* No margin also drops the browser's own date and address lines. Here, so other pages keep theirs. */}
            <style>{'@page { margin: 0 }'}</style>
            {/* The receipt's letterhead. Negative margins: to the paper's edges, over the shell's padding. */}
            <div
              data-theme="site"
              className="relative -mx-11 -mt-5 hidden flex-col gap-10 overflow-hidden bg-bg px-11 py-10 sm:-mt-8 print:flex"
            >
              <svg
                aria-hidden
                className="absolute top-14 left-15 size-px overflow-visible fill-none stroke-2 opacity-60"
              >
                {TRAILS.map(([radius, length, start, look]) => (
                  <circle
                    key={radius}
                    r={radius}
                    pathLength={100}
                    strokeDasharray={`${length} ${100 - length}`}
                    strokeDashoffset={-start}
                    className={look}
                  />
                ))}
              </svg>
              <div className="relative self-start">
                <Logo />
              </div>
              <div className="relative flex items-end justify-between gap-6">
                <div className="flex min-w-0 flex-col gap-2">
                  <p className="text-4xl leading-none font-bold">{o.orderNo}</p>
                  <p className="text-sm break-words text-body">
                    {t('receiptFor', { name: user?.fullName ?? '', email: user?.email ?? '' })}
                  </p>
                </div>
                <span data-theme="paper">
                  <StatusBadge status={o.status} />
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
              <h1 className="text-2xl sm:text-4xl">{o.orderNo}</h1>
              <div className="flex flex-wrap gap-2">
                <StatusBadge status={o.status} />
                <Button size="sm" icon="dl" onClick={() => window.print()}>
                  {t('print')}
                </Button>
              </div>
            </div>
            {checking && !o.enrolled && (
              <Banner tone="info">{k('underReview', { no: o.orderNo })}</Banner>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Card className="print:px-0">
                <Label>{t('course')}</Label>
                <h2 className="text-base">{o.courseTitle}</h2>
                <p className="text-sm text-muted">
                  {f.dateTime(o.paidAt ?? o.createdAt)} (Asia/Dhaka)
                </p>
                <div className="flex flex-wrap gap-2 print:hidden">
                  {o.enrolled && (
                    <ButtonLink size="sm" href={`/learn/${o.courseSlug}`}>
                      {t('goToCourse')}
                    </ButtonLink>
                  )}
                  {live && (
                    <ButtonLink size="sm" variant="primary" href={`/checkout/${o.courseSlug}`}>
                      {t('resume')}
                    </ButtonLink>
                  )}
                </div>
              </Card>
              <Card className="print:px-4">
                <dl className="flex flex-col gap-1.5 text-sm">
                  <div className="flex justify-between">
                    <dt>{t('price')}</dt>
                    <dd>{f.money(o.listPrice)}</dd>
                  </div>
                  {Number(o.discountAmount) > 0 && (
                    <div className="flex justify-between">
                      <dt>{t('coupon', { code: o.couponCode ?? '' })}</dt>
                      <dd>− {f.money(o.discountAmount)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-bold print:-mx-4 print:mt-1 print:rounded-lg print:bg-brand print:px-4 print:py-3">
                    <dt>{t('total')}</dt>
                    <dd>{f.money(o.totalAmount)}</dd>
                  </div>
                  {Number(o.refundedAmount) > 0 && (
                    <div className="flex justify-between text-error">
                      <dt>{t('refunded')}</dt>
                      <dd>− {f.money(o.refundedAmount)}</dd>
                    </div>
                  )}
                </dl>
              </Card>
            </div>
            <h2 className="text-lg sm:text-xl">{t('attempts')}</h2>
            <DataTable
              rows={o.payments}
              rowKey={(p) => p.id}
              empty={<p className="text-sm text-muted">{t('noAttempts')}</p>}
              columns={[
                { key: 'time', header: t('time'), cell: (p) => f.dateTime(p.initiatedAt) },
                {
                  key: 'amount',
                  header: t('amount'),
                  numeric: true,
                  cell: (p) => f.money(p.amount),
                },
                {
                  key: 'method',
                  header: t('method'),
                  cell: (p) =>
                    [p.cardType, p.transactionId].filter(Boolean).join(' · ') || c('none'),
                },
                {
                  key: 'status',
                  header: t('payment'),
                  cell: (p) => <StatusBadge status={p.status} />,
                },
              ]}
            />
            {o.refunds.length > 0 && (
              <>
                <h2 className="text-lg sm:text-xl">{t('refunds')}</h2>
                <DataTable
                  rows={o.refunds}
                  rowKey={(r) => r.id}
                  columns={[
                    {
                      key: 'time',
                      header: t('time'),
                      cell: (r) => f.dateTime(r.completedAt ?? r.requestedAt),
                    },
                    {
                      key: 'amount',
                      header: t('amount'),
                      numeric: true,
                      cell: (r) => f.money(r.amount),
                    },
                    {
                      key: 'status',
                      header: t('payment'),
                      cell: (r) => <StatusBadge status={r.status} />,
                    },
                  ]}
                />
              </>
            )}
            <div className="rounded-glass bg-glass p-5 text-base print:hidden">
              {t('help')}
              {!!refundDays && ` ${c('refundWithin', { days: refundDays })}`}
            </div>
          </div>
        )
      }}
    </QueryView>
  )
}
