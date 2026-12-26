'use client'

import { Can } from '@/components/auth/can'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import {
  payments,
  reviewPayment,
  type PaymentRow,
  type PaymentTab,
} from '@/lib/api/endpoints/admin'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Button, ButtonLink } from '@/components/ui/button'
import { PageHeader, StatusBadge } from '@/components/ui/display'
import { ConfirmDialog } from '@/components/ui/dialog'
import { DataTable, Pager } from '@/components/ui/table'
import { Tabs } from '@/components/ui/tabs'
import { QueryView } from '@/components/ui/query-view'

/**
 * W3-11: Needs review / Duplicates / Stuck / Failed. Review = approve (pays the order) or reject. A rejected gateway
 * payment is money owed back; a rejected bKash payment (D-059) books nothing and the student gets the reason by email.
 */
export default function PaymentsPage() {
  const t = useTranslations('admin.payments')
  const [tab, setTab] = useState<PaymentTab>('review')
  return (
    <>
      <PageHeader title={t('title')} />
      <Tabs
        label={t('title')}
        value={tab}
        onChange={(v) => setTab(v as PaymentTab)}
        tabs={(['review', 'duplicates', 'stuck', 'failed'] as const).map((id) => ({
          id,
          label: t(`tabs.${id}`),
          content: () => <Queue tab={id} />,
        }))}
      />
    </>
  )
}

function Queue({ tab }: { tab: PaymentTab }) {
  const t = useTranslations('admin.payments')
  const c = useTranslations('common')
  const f = useFormat()
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [decide, setDecide] = useState<{ p: PaymentRow; d: 'release' | 'refuse' } | null>(null)
  const q = useQuery({
    queryKey: ['admin', 'payments', tab, page],
    queryFn: () => payments(tab, page),
    placeholderData: keepPreviousData,
  })
  const approvingBkash = decide?.p.method === 'BKASH' && decide.d === 'release'
  return (
    <>
      <p className="text-sm text-muted">{t(`hint.${tab}`)}</p>
      <QueryView query={q}>
        {(p) => (
          <>
            <DataTable
              rows={p.items}
              rowKey={(x) => x.id}
              empty={<p className="text-sm text-muted">{t('empty')}</p>}
              columns={[
                {
                  key: 'o',
                  header: t('order'),
                  cell: (x) => (
                    <Link href={`/admin/orders/${x.orderId}`} className="font-bold hover:underline">
                      {x.orderNo}
                    </Link>
                  ),
                },
                { key: 'c', header: t('course'), cell: (x) => x.courseTitle },
                {
                  key: 'st',
                  header: t('student'),
                  cell: (x) => (
                    <span className="flex flex-col">
                      <b>{x.student.fullName}</b>
                      <span className="text-xs text-muted">{x.student.email}</span>
                    </span>
                  ),
                },
                {
                  key: 'd',
                  header: t('details'),
                  cell: (x) =>
                    x.method === 'BKASH' ? (
                      <span className="flex flex-col">
                        <b>bKash</b>
                        <span>{t('from', { number: x.payerAccount ?? '' })}</span>
                        <span className="font-mono">{t('trx', { id: x.transactionId ?? '' })}</span>
                      </span>
                    ) : (
                      t('gateway')
                    ),
                },
                { key: 'a', header: t('amount'), numeric: true, cell: (x) => f.money(x.amount) },
                { key: 's', header: t('status'), cell: (x) => <StatusBadge status={x.status} /> },
                {
                  key: 'r',
                  header: t('risk'),
                  cell: (x) => x.riskTitle ?? x.failureReason ?? c('none'),
                },
                { key: 'w', header: t('when'), cell: (x) => f.dateTime(x.initiatedAt) },
                {
                  key: 'act',
                  header: '',
                  cell: (x) =>
                    tab === 'review' ? (
                      <span className="flex gap-1.5">
                        <Can perm="admin.payments.release">
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => setDecide({ p: x, d: 'release' })}
                          >
                            {t('release')}
                          </Button>
                        </Can>
                        <Can perm="admin.payments.refuse">
                          <Button size="sm" onClick={() => setDecide({ p: x, d: 'refuse' })}>
                            {t('refuse')}
                          </Button>
                        </Can>
                      </span>
                    ) : tab === 'duplicates' && Number(x.refunded) < Number(x.amount) ? (
                      <Can perm="admin.refunds.create">
                        <ButtonLink size="sm" href={`/admin/orders/${x.orderId}`}>
                          {t('refund')}
                        </ButtonLink>
                      </Can>
                    ) : null,
                },
              ]}
            />
            <Pager page={p.page} pageSize={p.pageSize} total={p.total} onPage={setPage} />
          </>
        )}
      </QueryView>
      <ConfirmDialog
        open={!!decide}
        danger={decide?.d === 'refuse'}
        reason={!approvingBkash}
        onClose={() => setDecide(null)}
        title={decide ? t(`${decide.d}Title`, { no: decide.p.orderNo }) : ''}
        body={
          !decide
            ? ''
            : decide.p.method === 'BKASH'
              ? t(`${decide.d}BodyBkash`, {
                  amount: f.money(decide.p.amount),
                  number: decide.p.payerAccount ?? '',
                  id: decide.p.transactionId ?? '',
                })
              : t(`${decide.d}Body`)
        }
        onConfirm={async (reason) => {
          const note = approvingBkash ? `bKash ${decide!.p.transactionId} checked` : reason
          await reviewPayment(decide!.p.id, decide!.d, note)
          await qc.invalidateQueries({ queryKey: ['admin'] })
        }}
      />
    </>
  )
}
