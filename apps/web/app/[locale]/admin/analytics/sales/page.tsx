'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { sales } from '@/lib/api/endpoints/admin'
import { useFormat } from '@/lib/format/use-format'
import { Card, Kpi, PageHeader } from '@/components/ui/display'
import { QueryView } from '@/components/ui/query-view'
import { Bars, LineChart } from '@/components/kit/charts'
import { PeriodPicker, usePeriod } from '@/features/admin/period'

/** W3-20: #4 revenue by course / day / source (net of refunds), #6 failure + abandoned checkout, #10 repeat purchase. */
export default function SalesPage() {
  const t = useTranslations('admin.sales')
  const f = useFormat()
  const p = usePeriod()
  const q = useQuery({ queryKey: ['admin', 'sales', p.period], queryFn: () => sales(p.period) })
  return (
    <>
      <PageHeader title={t('title')} />
      <PeriodPicker p={p} />
      <QueryView query={q}>
        {(s) => (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Kpi label={t('failureRate')} value={f.percent(s.payments.paymentFailureRate)} />
              <Kpi label={t('abandoned')} value={f.percent(s.payments.abandonedCheckoutRate)} />
              <Kpi label={t('repeat')} value={f.percent(s.repeatPurchase.rate)} />
              <Kpi label={t('buyers')} value={f.number(s.repeatPurchase.buyers)} />
            </div>
            <Card>
              <h2 className="text-base">{t('byDay')}</h2>
              <LineChart
                label={t('byDay')}
                points={s.byDay.map((d) => ({ x: d.day, y: Number(d.net) }))}
                format={f.money}
                empty={t('noData')}
              />
            </Card>
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
              <Card>
                <h2 className="text-base">{t('byCourse')}</h2>
                <Bars
                  empty={t('noData')}
                  items={s.byCourse.map((x) => ({
                    label: x.title ?? x.courseId,
                    value: Number(x.net),
                    display: f.money(x.net),
                  }))}
                />
              </Card>
              <Card>
                <h2 className="text-base">{t('bySource')}</h2>
                <Bars
                  empty={t('noData')}
                  items={s.bySource.map((x) => ({
                    label: x.channel,
                    value: Number(x.net),
                    display: f.money(x.net),
                  }))}
                />
              </Card>
            </div>
          </>
        )}
      </QueryView>
    </>
  )
}
