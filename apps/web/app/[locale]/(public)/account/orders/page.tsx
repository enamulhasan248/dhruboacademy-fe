'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { myOrders, type OrderSummary } from '@/lib/api/endpoints/commerce'
import { useFormat } from '@/lib/format/use-format'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, PageHeader, StatusBadge } from '@/components/ui/display'
import { SelectField } from '@/components/ui/form'
import { DataTable, Pager } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { useMountTime } from '@/features/auth/countdown'
import { InReviewNotes, useInReview } from '@/features/checkout/in-review'
import { inReview } from '@/features/checkout/outcome'

const STATUSES = [
  'PENDING',
  'PAID',
  'EXPIRED',
  'CANCELLED',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
] as const

/** W1-16: order + payment badges; a live pending order offers Resume payment. */
export default function OrdersPage() {
  const t = useTranslations('orders')
  const now = useMountTime()
  const s = useTranslations('status')
  const c = useTranslations('common')
  const f = useFormat()
  const waiting = useInReview()
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const q = useQuery({
    queryKey: ['commerce', 'myOrders', { status, page }],
    queryFn: () => myOrders({ status: status || undefined, page, pageSize: 20 }),
    placeholderData: keepPreviousData,
  })
  const pendingLive = (o: OrderSummary) =>
    o.status === 'PENDING' && !inReview(o.status, o.paymentStatus) && Date.parse(o.expiresAt) > now
  return (
    <>
      <PageHeader title={t('title')} />
      <InReviewNotes orders={waiting} />
      <SelectField
        wrap="w-52"
        label={t('filter')}
        value={status}
        onChange={(e) => {
          setStatus(e.target.value)
          setPage(1)
        }}
        options={[['', t('allStatuses')], ...STATUSES.map((x) => [x, s(x)] as const)]}
      />
      <QueryView query={q}>
        {(p) =>
          !p.total && !status ? (
            <EmptyState
              title={t('emptyTitle')}
              body={t('emptyBody')}
              action={
                <ButtonLink variant="primary" href="/courses">
                  {c('browseCourses')}
                </ButtonLink>
              }
            />
          ) : (
            <>
              <DataTable
                caption={t('title')}
                rows={p.items}
                rowKey={(o) => o.id}
                href={(o) => `/account/orders/${o.id}`}
                columns={[
                  { key: 'no', header: t('order'), cell: (o) => <b>{o.orderNo}</b> },
                  { key: 'date', header: t('date'), cell: (o) => f.date(o.createdAt) },
                  { key: 'course', header: t('course'), cell: (o) => o.courseTitle },
                  {
                    key: 'amount',
                    header: t('amount'),
                    numeric: true,
                    cell: (o) => f.money(o.totalAmount),
                  },
                  {
                    key: 'status',
                    header: t('orderStatus'),
                    cell: (o) => <StatusBadge status={o.status} />,
                  },
                  {
                    key: 'pay',
                    header: t('payment'),
                    cell: (o) =>
                      o.paymentStatus ? <StatusBadge status={o.paymentStatus} /> : c('none'),
                  },
                  {
                    key: 'act',
                    header: '',
                    cell: (o) => (
                      <ButtonLink
                        size="sm"
                        variant={pendingLive(o) ? 'primary' : 'outline'}
                        href={`/account/orders/${o.id}`}
                      >
                        {pendingLive(o) ? t('resume') : t('view')}
                      </ButtonLink>
                    ),
                  },
                ]}
              />
              <Pager page={p.page} pageSize={p.pageSize} total={p.total} onPage={setPage} />
            </>
          )
        }
      </QueryView>
    </>
  )
}
