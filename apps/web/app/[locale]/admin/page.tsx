'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { jobs, ledger, overview, refunds } from '@/lib/api/endpoints/admin'
import { useFormat } from '@/lib/format/use-format'
import { Link } from '@/i18n/navigation'
import { Card, Kpi, PageHeader } from '@/components/ui/display'
import { QueryView } from '@/components/ui/query-view'
import { Bars, LineChart } from '@/components/kit/charts'
import { PeriodPicker, delta, usePeriod } from '@/features/admin/period'

/** W3-01: date range, KPI tiles vs previous period, revenue chart, top courses / sources, needs attention. */
export default function AdminDashboard() {
  const t = useTranslations('admin.dash')
  const f = useFormat()
  const p = usePeriod()
  const q = useQuery({
    queryKey: ['admin', 'overview', p.period],
    queryFn: () => overview(p.period),
  })
  const j = useQuery({ queryKey: ['admin', 'jobs'], queryFn: jobs })
  const r = useQuery({
    queryKey: ['admin', 'refunds', 'open'],
    queryFn: () => refunds({ status: 'REQUESTED', pageSize: 1 }),
  })
  const l = useQuery({ queryKey: ['admin', 'ledger', 1], queryFn: () => ledger(1) })
  return (
    <>
      <PageHeader title={t('title')} />
      <PeriodPicker p={p} />
      <QueryView query={q}>
        {(o) => {
          const c = o.current
          const v = o.previous
          const attention: [string, number | undefined, string][] = [
            [t('toReview'), o.needsAttention.paymentsToReview, '/admin/payments'],
            [t('stuck'), o.needsAttention.stuckPayments, '/admin/payments'],
            [t('openRefunds'), r.data?.total, '/admin/refunds'],
            [t('failedJobs'), j.data?.deadLetter.length, '/admin/jobs'],
            [t('ledgerDiff'), l.data?.reconciliation.filter((x) => !x.ok).length, '/admin/ledger'],
          ]
          return (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                <Kpi
                  label={t('revenue')}
                  value={f.money(c.netRevenue)}
                  delta={delta(Number(c.netRevenue), Number(v.netRevenue))}
                />
                <Kpi
                  label={t('paidOrders')}
                  value={f.number(c.paidOrders)}
                  delta={delta(c.paidOrders, v.paidOrders)}
                />
                <Kpi
                  label={t('signups')}
                  value={f.number(c.signups)}
                  delta={delta(c.signups, v.signups)}
                />
                <Kpi
                  label={t('visits')}
                  value={f.number(c.visits)}
                  delta={delta(c.visits, v.visits)}
                />
                <Kpi
                  label={t('failureRate')}
                  value={f.percent(c.paymentFailureRate)}
                  delta={delta(c.paymentFailureRate, v.paymentFailureRate)}
                  invert
                />
              </div>
              <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[2fr_1fr]">
                <Card>
                  <h2 className="text-[19px]">{t('revenueOverTime')}</h2>
                  <LineChart
                    label={t('revenueOverTime')}
                    points={o.revenueByDay.map((d) => ({ x: d.day, y: Number(d.net) }))}
                    format={f.money}
                    empty={t('noData')}
                  />
                  <p className="text-xs text-muted">
                    {t('freshness', { at: o.computedAt ? f.dateTime(o.computedAt) : '—' })}
                  </p>
                </Card>
                <Card>
                  <h2 className="text-[19px]">{t('attention')}</h2>
                  {attention.map(([label, n, href]) => (
                    <Link
                      key={label}
                      href={href}
                      className="flex justify-between border-b border-hairline pb-2 text-sm hover:underline"
                    >
                      {label} <b className={n ? 'text-error' : ''}>{n ?? '…'}</b>
                    </Link>
                  ))}
                </Card>
              </div>
              <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
                <Card>
                  <h2 className="text-[19px]">{t('topCourses')}</h2>
                  <Bars
                    empty={t('noData')}
                    items={o.topCourses.map((x) => ({
                      label: x.title ?? x.courseId,
                      value: Number(x.net),
                      display: f.money(x.net),
                    }))}
                  />
                </Card>
                <Card>
                  <h2 className="text-[19px]">{t('topSources')}</h2>
                  <Bars
                    empty={t('noData')}
                    items={o.topSources.map((x) => ({
                      label: `${x.channel}${x.campaign ? ` · ${x.campaign}` : ''}`,
                      value: x.signups,
                      display: t('signupsN', { n: x.signups }),
                    }))}
                  />
                </Card>
              </div>
            </>
          )
        }}
      </QueryView>
    </>
  )
}
