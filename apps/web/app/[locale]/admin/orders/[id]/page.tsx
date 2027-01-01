'use client'

import { Can } from '@/components/auth/can'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useParams } from 'next/navigation'
import { adminOrder } from '@/lib/api/endpoints/admin'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Card, Label, StatusBadge } from '@/components/ui/display'
import { DataTable } from '@/components/ui/table'
import { QueryView } from '@/components/ui/query-view'
import { RefundForm } from '@/features/admin/refund-form'

/** W3-10: summary, attempts, refunds, enrollment, shares, ledger, raw gateway messages; create refund. */
export default function AdminOrderPage() {
  const t = useTranslations('admin.order')
  const c = useTranslations('common')
  const f = useFormat()
  const { id } = useParams<{ id: string }>()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => adminOrder(id) })
  return (
    <QueryView query={q}>
      {(o) => (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl">{o.orderNo}</h1>
            <StatusBadge status={o.status} />
          </div>
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <Card>
              {[
                [
                  t('student'),
                  <Link key="u" href={`/admin/users/${o.user.id}`} className="text-link underline">
                    {o.user.fullName} · {o.user.email}
                  </Link>,
                ],
                [t('course'), o.courseTitle],
                [t('created'), f.dateTime(o.createdAt)],
                [t('paid'), o.paidAt ? f.dateTime(o.paidAt) : c('none')],
                [t('enrolled'), o.enrolled ? c('yes') : c('no')],
                [
                  t('source'),
                  o.attribution
                    ? `${o.attribution.channel}${o.attribution.utmCampaign ? ` · ${o.attribution.utmCampaign}` : ''}`
                    : c('none'),
                ],
              ].map(([k, v], i) => (
                <div
                  key={i}
                  className="flex justify-between gap-3 border-b border-hairline pb-2 text-sm"
                >
                  <Label>{k}</Label>
                  <span className="text-right">{v}</span>
                </div>
              ))}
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
                <div className="flex justify-between text-error">
                  <dt>{t('refunded')}</dt>
                  <dd>{f.money(o.refundedAmount)}</dd>
                </div>
              </dl>
            </Card>
          </div>
          <h2 className="text-lg">{t('attempts')}</h2>
          <DataTable
            rows={o.payments}
            rowKey={(p) => p.id}
            columns={[
              {
                key: 'tr',
                header: t('tranId'),
                cell: (p) => <span className="font-mono text-xs">{p.tranId}</span>,
              },
              { key: 'a', header: t('amount'), numeric: true, cell: (p) => f.money(p.amount) },
              { key: 's', header: t('status'), cell: (p) => <StatusBadge status={p.status} /> },
              {
                key: 'c',
                header: t('card'),
                cell: (p) =>
                  [p.cardType, p.payerAccount, p.transactionId].filter(Boolean).join(' · ') ||
                  c('none'),
              },
              { key: 'w', header: t('when'), cell: (p) => f.dateTime(p.initiatedAt) },
              { key: 'r', header: t('failure'), cell: (p) => p.failureReason ?? c('none') },
            ]}
          />
          {o.refunds.length > 0 && (
            <>
              <h2 className="text-lg">{t('refunds')}</h2>
              <DataTable
                rows={o.refunds}
                rowKey={(r) => r.id}
                columns={[
                  { key: 'a', header: t('amount'), numeric: true, cell: (r) => f.money(r.amount) },
                  { key: 'm', header: t('method'), cell: (r) => <StatusBadge status={r.method} /> },
                  { key: 's', header: t('status'), cell: (r) => <StatusBadge status={r.status} /> },
                  {
                    key: 'w',
                    header: t('when'),
                    cell: (r) => f.dateTime(r.completedAt ?? r.requestedAt),
                  },
                ]}
              />
            </>
          )}
          {o.status !== 'PENDING' &&
            o.status !== 'EXPIRED' &&
            o.status !== 'CANCELLED' &&
            Number(o.totalAmount) > Number(o.refundedAmount) && (
              <Can perm="admin.refunds.create">
                <RefundForm
                  order={o}
                  onDone={() => qc.invalidateQueries({ queryKey: ['admin'] })}
                />
              </Can>
            )}
          <h2 className="text-lg">{t('shares')}</h2>
          <DataTable
            rows={o.earnings}
            rowKey={(e) => `${e.teacherId}-${e.createdAt}-${e.entryType}`}
            empty={<p className="text-sm text-muted">{c('none')}</p>}
            columns={[
              { key: 't', header: t('type'), cell: (e) => e.entryType },
              {
                key: 'p',
                header: t('share'),
                numeric: true,
                cell: (e) => (e.sharePercent ? `${Number(e.sharePercent)}%` : c('none')),
              },
              { key: 'a', header: t('amount'), numeric: true, cell: (e) => f.money(e.amount) },
            ]}
          />
          <h2 className="text-lg">{t('ledger')}</h2>
          <DataTable
            rows={o.ledger}
            rowKey={(l) => l.id}
            empty={<p className="text-sm text-muted">{c('none')}</p>}
            columns={[
              { key: 't', header: t('type'), cell: (l) => l.txnType },
              { key: 'd', header: t('debit'), cell: (l) => l.debit },
              { key: 'c', header: t('credit'), cell: (l) => l.credit },
              { key: 'a', header: t('amount'), numeric: true, cell: (l) => f.money(l.amount) },
              { key: 'w', header: t('when'), cell: (l) => f.dateTime(l.occurredAt) },
            ]}
          />
          <details className="rule bg-white p-4">
            <summary className="cursor-pointer font-bold">
              {t('gateway', { n: o.gatewayEvents.length })}
            </summary>
            <div className="mt-3 flex flex-col gap-3">
              {o.gatewayEvents.map((g) => (
                <div
                  key={g.id}
                  className="flex flex-col gap-1 border-b border-hairline pb-2 text-xs"
                >
                  <span>
                    <b>{g.eventType}</b> · {f.dateTime(g.receivedAt)} · {g.gatewayStatus ?? '—'} ·{' '}
                    {t('signature')}:{' '}
                    {g.signatureValid == null ? '—' : g.signatureValid ? c('yes') : c('no')} ·{' '}
                    {g.processingOutcome ?? '—'}
                  </span>
                  <pre className="max-h-40 overflow-auto rounded-lg bg-surface p-2 font-mono">
                    {JSON.stringify(g.payload, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          </details>
        </>
      )}
    </QueryView>
  )
}
