'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { ledger } from '@/lib/api/endpoints/admin'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Banner, Card, PageHeader, StatusBadge } from '@/components/ui/display'
import { DataTable, Pager } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'

/** W3-16: account balances, reconciliation (red when operational ≠ ledger), entries. */
export default function LedgerPage() {
  const t = useTranslations('admin.ledger')
  const c = useTranslations('common')
  const f = useFormat()
  const [page, setPage] = useState(1)
  const q = useQuery({
    queryKey: ['admin', 'ledger', page],
    queryFn: () => ledger(page),
    placeholderData: keepPreviousData,
  })
  return (
    <>
      <PageHeader title={t('title')} />
      <QueryView query={q}>
        {(l) => {
          const bad = l.reconciliation.filter((r) => !r.ok)
          return (
            <>
              {bad.length ? (
                <Banner tone="error">{t('mismatch', { n: bad.length })}</Banner>
              ) : (
                <Banner tone="success">{t('balanced')}</Banner>
              )}
              <Card>
                <h2 className="text-base">{t('reconciliation')}</h2>
                <DataTable
                  rows={l.reconciliation}
                  rowKey={(r) => r.check}
                  columns={[
                    { key: 'c', header: t('check'), cell: (r) => r.check },
                    {
                      key: 'o',
                      header: t('operational'),
                      numeric: true,
                      cell: (r) => f.money(r.operational),
                    },
                    {
                      key: 'l',
                      header: t('ledger'),
                      numeric: true,
                      cell: (r) => f.money(r.ledger),
                    },
                    {
                      key: 's',
                      header: '',
                      cell: (r) => <StatusBadge status={r.ok ? 'OK' : 'FAILED'} />,
                    },
                  ]}
                />
              </Card>
              <h2 className="text-lg">{t('balances')}</h2>
              <DataTable
                rows={l.balances}
                rowKey={(b) => `${b.account}-${b.teacherId}`}
                columns={[
                  { key: 'a', header: t('account'), cell: (b) => <b>{b.account}</b> },
                  { key: 'd', header: t('debits'), numeric: true, cell: (b) => f.money(b.debits) },
                  {
                    key: 'c',
                    header: t('credits'),
                    numeric: true,
                    cell: (b) => f.money(b.credits),
                  },
                  {
                    key: 'b',
                    header: t('balance'),
                    numeric: true,
                    cell: (b) => f.money(b.balance),
                  },
                ]}
              />
              <h2 className="text-lg">{t('entries')}</h2>
              <DataTable
                rows={l.entries.items}
                rowKey={(e) => e.id}
                columns={[
                  { key: 'w', header: t('when'), cell: (e) => f.dateTime(e.occurredAt) },
                  { key: 't', header: t('type'), cell: (e) => e.txnType },
                  { key: 'd', header: t('debit'), cell: (e) => e.debit },
                  { key: 'c', header: t('credit'), cell: (e) => e.credit },
                  { key: 'a', header: t('amount'), numeric: true, cell: (e) => f.money(e.amount) },
                  {
                    key: 'o',
                    header: t('order'),
                    cell: (e) =>
                      e.orderId ? (
                        <Link href={`/admin/orders/${e.orderId}`} className="text-link underline">
                          {t('open')}
                        </Link>
                      ) : (
                        c('none')
                      ),
                  },
                ]}
              />
              <Pager
                page={l.entries.page}
                pageSize={l.entries.pageSize}
                total={l.entries.total}
                onPage={setPage}
              />
            </>
          )
        }}
      </QueryView>
    </>
  )
}
