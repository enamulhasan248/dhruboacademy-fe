'use client'

import { Can } from '@/components/auth/can'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { overview } from '@/lib/api/endpoints/admin'
import { useFormat } from '@/lib/format/use-format'
import { ButtonLink } from '@/components/ui/button'
import { Banner, Kpi, PageHeader } from '@/components/ui/display'
import { QueryView } from '@/components/ui/query-view'
import { PeriodPicker, delta, usePeriod } from '@/features/admin/period'

/** W3-17: must-have metrics with the previous period, links to the detail pages, data freshness. */
export default function AnalyticsOverview() {
  const t = useTranslations('admin.analytics')
  const f = useFormat()
  const p = usePeriod()
  const q = useQuery({
    queryKey: ['admin', 'overview', p.period],
    queryFn: () => overview(p.period),
  })
  return (
    <>
      <PageHeader title={t('title')} />
      <PeriodPicker p={p} />
      <Banner tone="info">{t('freshness')}</Banner>
      <QueryView query={q}>
        {(o) => {
          const c = o.current
          const v = o.previous
          const signupToPaid = c.signups ? (100 * c.paidOrders) / c.signups : 0
          return (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <Kpi
                  label={t('signups')}
                  value={f.number(c.signups)}
                  delta={delta(c.signups, v.signups)}
                />
                <Kpi
                  label={t('revenue')}
                  value={f.money(c.netRevenue)}
                  delta={delta(Number(c.netRevenue), Number(v.netRevenue))}
                />
                <Kpi label={t('conversion')} value={f.percent(signupToPaid)} />
                <Kpi
                  label={t('failureRate')}
                  value={f.percent(c.paymentFailureRate)}
                  delta={delta(c.paymentFailureRate, v.paymentFailureRate)}
                  invert
                />
              </div>
              {c.visits + c.signups + c.paidOrders === 0 && (
                <p className="text-sm text-muted">{t('lowData')}</p>
              )}
              <div className="flex flex-wrap gap-2.5">
                <Can open="/admin/analytics/acquisition">
                  <ButtonLink trailing="arrow" href="/admin/analytics/acquisition">
                    {t('acquisition')}
                  </ButtonLink>
                </Can>
                <Can open="/admin/analytics/courses">
                  <ButtonLink trailing="arrow" href="/admin/analytics/courses">
                    {t('courses')}
                  </ButtonLink>
                </Can>
                <Can open="/admin/analytics/sales">
                  <ButtonLink trailing="arrow" href="/admin/analytics/sales">
                    {t('sales')}
                  </ButtonLink>
                </Can>
                <Can open="/admin/analytics/engagement">
                  <ButtonLink trailing="arrow" href="/admin/analytics/engagement">
                    {t('engagement')}
                  </ButtonLink>
                </Can>
              </div>
            </>
          )
        }}
      </QueryView>
    </>
  )
}
