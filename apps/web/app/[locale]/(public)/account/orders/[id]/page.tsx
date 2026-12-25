'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useParams } from 'next/navigation'
import { getOrder } from '@/lib/api/endpoints/commerce'
import { useSession } from '@/lib/auth/session'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, Label, StatusBadge } from '@/components/ui/display'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { useMountTime } from '@/features/auth/countdown'

/** W1-17: totals, coupon, every payment attempt, refunds, receipt (print / save as PDF). */
export default function OrderPage() {
  const t = useTranslations('orders')
  const now = useMountTime()
  const c = useTranslations('common')
  const f = useFormat()
  const { id } = useParams<{ id: string }>()
  const { user } = useSession()
  const q = useQuery({ queryKey: ['commerce', 'order', id], queryFn: () => getOrder(id) })
  return (
    <QueryView query={q}>
      {(o) => {
        const live = o.status === 'PENDING' && Date.parse(o.expiresAt) > now
        return (
          <div className="flex flex-col gap-5">
            <nav aria-label={t('title')} className="flex gap-1.5 text-xs text-muted print:hidden">
              <Link href="/account/orders" className="hover:underline">
                {t('title')}
              </Link>
              <span aria-hidden>/</span>
              <span className="font-bold text-ink">{o.orderNo}</span>
            </nav>
            <div className="hidden print:block">
              <div className="text-2xl font-bold">{c('brand')}</div>
              <p className="text-sm">
                {t('receiptFor', { name: user?.fullName ?? '', email: user?.email ?? '' })}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl sm:text-[32px]">{o.orderNo}</h1>
              <div className="flex flex-wrap gap-2">
                <StatusBadge status={o.status} />
                <Button size="sm" icon="dl" className="print:hidden" onClick={() => window.print()}>
                  {t('print')}
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Card>
                <Label>{t('course')}</Label>
                <h2 className="text-base">{o.courseTitle}</h2>
                <p className="text-[12px] text-muted">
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
              <Card>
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
                  <div className="flex justify-between text-base font-bold">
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
            <h2 className="text-lg sm:text-[20px]">{t('attempts')}</h2>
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
                { key: 'method', header: t('method'), cell: (p) => p.cardType ?? c('none') },
                {
                  key: 'status',
                  header: t('payment'),
                  cell: (p) => <StatusBadge status={p.status} />,
                },
              ]}
            />
            {o.refunds.length > 0 && (
              <>
                <h2 className="text-lg sm:text-[20px]">{t('refunds')}</h2>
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
            <div className="rounded-[20px] bg-glass p-5 text-[15px] print:hidden">{t('help')}</div>
          </div>
        )
      }}
    </QueryView>
  )
}
