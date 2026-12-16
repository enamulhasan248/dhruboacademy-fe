'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { adminOrders } from '@/lib/api/endpoints/admin'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { PageHeader, StatusBadge } from '@/components/ui/display'
import { Segmented, TextField } from '@/components/ui/form'
import { DataTable, Pager } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'

const TABS = [
  '',
  'PAID',
  'PENDING',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
  'EXPIRED',
  'CANCELLED',
] as const

/** W3-09: all orders; quick status tabs; search by order no. or email. */
export default function AdminOrdersPage() {
  const t = useTranslations('admin.orders')
  const s = useTranslations('status')
  const c = useTranslations('common')
  const f = useFormat()
  const [q, setQ] = useState(useSearchParams().get('q') ?? '')
  const [status, setStatus] = useState<(typeof TABS)[number]>('')
  const [page, setPage] = useState(1)
  const list = useQuery({
    queryKey: ['admin', 'orders', { q, status, page }],
    queryFn: () =>
      adminOrders({ q: q || undefined, status: status || undefined, page, pageSize: 20 }),
    placeholderData: keepPreviousData,
  })
  return (
    <>
      <PageHeader title={t('title')} />
      <div className="flex flex-wrap items-end gap-3">
        <Segmented
          label={t('status')}
          value={status}
          onChange={(v) => (setStatus(v), setPage(1))}
          options={TABS.map((x) => [x, x ? s(x) : c('all')] as const)}
        />
        <TextField
          wrap="flex-[1_1_240px]"
          type="search"
          label={t('search')}
          placeholder="ORD-2026-000123"
          value={q}
          onChange={(e) => (setQ(e.target.value), setPage(1))}
        />
      </div>
      <QueryView query={list}>
        {(p) => (
          <>
            <DataTable
              rows={p.items}
              rowKey={(o) => o.id}
              href={(o) => `/admin/orders/${o.id}`}
              columns={[
                {
                  key: 'n',
                  header: t('order'),
                  cell: (o) => (
                    <Link href={`/admin/orders/${o.id}`} className="font-bold hover:underline">
                      {o.orderNo}
                    </Link>
                  ),
                },
                { key: 'd', header: t('date'), cell: (o) => f.dateTime(o.createdAt) },
                { key: 'u', header: t('student'), cell: (o) => o.user.email },
                { key: 'c', header: t('course'), cell: (o) => o.courseTitle },
                {
                  key: 'a',
                  header: t('amount'),
                  numeric: true,
                  cell: (o) => f.money(o.totalAmount),
                },
                { key: 's', header: t('status'), cell: (o) => <StatusBadge status={o.status} /> },
                {
                  key: 'p',
                  header: t('payment'),
                  cell: (o) =>
                    o.paymentStatus ? <StatusBadge status={o.paymentStatus} /> : c('none'),
                },
              ]}
            />
            <Pager page={p.page} pageSize={p.pageSize} total={p.total} onPage={setPage} />
          </>
        )}
      </QueryView>
    </>
  )
}
