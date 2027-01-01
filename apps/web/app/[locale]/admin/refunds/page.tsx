'use client'

import { Can } from '@/components/auth/can'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { newIdempotencyKey } from '@/lib/api/client'
import { cancelRefund, completeRefund, refunds, type RefundRow } from '@/lib/api/endpoints/admin'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { PageHeader, StatusBadge } from '@/components/ui/display'
import { ConfirmDialog } from '@/components/ui/dialog'
import { SelectField, TextField } from '@/components/ui/form'
import { DataTable, Pager } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'

/** W3-12: refunds; a manual one is completed with the bKash / bank reference. New refunds start on the order page. */
export default function RefundsPage() {
  const t = useTranslations('admin.refunds')
  const s = useTranslations('status')
  const c = useTranslations('common')
  const f = useFormat()
  const errorMessage = useErrorMessage()
  const qc = useQueryClient()
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [complete, setComplete] = useState<RefundRow | null>(null)
  const [ref, setRef] = useState('')
  const q = useQuery({
    queryKey: ['admin', 'refunds', { status, page }],
    queryFn: () => refunds({ status: status || undefined, page, pageSize: 20 }),
    placeholderData: keepPreviousData,
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] })
  return (
    <>
      <PageHeader title={t('title')} sub={t('sub')} />
      <SelectField
        wrap="w-44"
        label={t('status')}
        value={status}
        onChange={(e) => (setStatus(e.target.value), setPage(1))}
        options={[
          ['', c('all')],
          ...(['REQUESTED', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED'] as const).map(
            (x) => [x, s(x)] as const,
          ),
        ]}
      />
      <QueryView query={q}>
        {(p) => (
          <>
            <DataTable
              rows={p.items}
              rowKey={(r) => r.id}
              columns={[
                {
                  key: 'o',
                  header: t('order'),
                  cell: (r) => (
                    <Link href={`/admin/orders/${r.orderId}`} className="font-bold hover:underline">
                      {r.orderNo}
                    </Link>
                  ),
                },
                { key: 'a', header: t('amount'), numeric: true, cell: (r) => f.money(r.amount) },
                { key: 'm', header: t('method'), cell: (r) => <StatusBadge status={r.method} /> },
                { key: 's', header: t('status'), cell: (r) => <StatusBadge status={r.status} /> },
                { key: 'r', header: t('reason'), cell: (r) => r.reason },
                {
                  key: 'x',
                  header: t('reference'),
                  cell: (r) => r.externalReference ?? r.gatewayRefundRef ?? c('none'),
                },
                {
                  key: 'w',
                  header: t('when'),
                  cell: (r) => f.dateTime(r.completedAt ?? r.requestedAt),
                },
                {
                  key: 'act',
                  header: '',
                  cell: (r) =>
                    r.status === 'REQUESTED' && (
                      <span className="flex gap-1.5">
                        {r.method === 'MANUAL' && (
                          <Can perm="admin.refunds.complete">
                            <Button size="sm" variant="primary" onClick={() => setComplete(r)}>
                              {t('complete')}
                            </Button>
                          </Can>
                        )}
                        <Can perm="admin.refunds.cancel">
                          <Button
                            size="sm"
                            onClick={() =>
                              cancelRefund(r.id, newIdempotencyKey()).then(
                                () => (toast.success(t('cancelledToast')), refresh()),
                                (e) => toast.error(errorMessage(e)),
                              )
                            }
                          >
                            {c('cancel')}
                          </Button>
                        </Can>
                      </span>
                    ),
                },
              ]}
            />
            <Pager page={p.page} pageSize={p.pageSize} total={p.total} onPage={setPage} />
          </>
        )}
      </QueryView>
      <ConfirmDialog
        open={!!complete}
        onClose={() => (setComplete(null), setRef(''))}
        title={t('completeTitle', { no: complete?.orderNo ?? '' })}
        body={t('completeBody')}
        confirmLabel={t('complete')}
        onConfirm={async () => {
          if (!ref.trim()) throw new Error('reference')
          await completeRefund(complete!.id, ref.trim(), newIdempotencyKey())
          await refresh()
        }}
      >
        <TextField
          label={t('reference')}
          required
          maxLength={150}
          value={ref}
          onChange={(e) => setRef(e.target.value)}
        />
      </ConfirmDialog>
    </>
  )
}
