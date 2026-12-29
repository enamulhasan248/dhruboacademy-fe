'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { getOrder, type Order } from '@/lib/api/endpoints/commerce'
import { SLOW_AFTER_MS, outcomeOf, type Outcome } from '@/features/checkout/outcome'
import { useFormat } from '@/lib/format/use-format'
import { ButtonLink } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { QueryView } from '@/components/ui/query-view'
import { Section } from '@/components/kit/sections'

const SETTLED: Outcome[] = ['success', 'failed', 'cancelled', 'rejected', 'expired', 'owned']

export default function ResultPage() {
  const id = useSearchParams().get('order') ?? ''
  const [start] = useState(() => Date.now())
  const [now, setNow] = useState(start)
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['commerce', 'order', id],
    queryFn: () => getOrder(id),
    enabled: !!id,
    refetchInterval: (query) => {
      const o = query.state.data
      if (!o) return 2000
      return SETTLED.includes(outcomeOf(o, Date.now() - start))
        ? false
        : Date.now() - start > SLOW_AFTER_MS || outcomeOf(o, 0) === 'review'
          ? 15_000 // a person decides: no hurry
          : 2000
    },
  })
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5000)
    return () => clearInterval(t)
  }, [])
  const outcome = q.data ? outcomeOf(q.data, now - start) : null
  useEffect(() => {
    if (outcome === 'success') qc.invalidateQueries({ queryKey: ['learning'] })
    // The other pages must not go on saying that this payment is being checked.
    if (outcome && SETTLED.includes(outcome))
      qc.invalidateQueries({ queryKey: ['commerce', 'myOrders'] })
  }, [outcome, qc])
  return (
    <Section narrow>
      <QueryView query={q}>
        {(o) => <Result order={o} outcome={outcomeOf(o, now - start)} />}
      </QueryView>
    </Section>
  )
}

function Result({ order: o, outcome }: { order: Order; outcome: Outcome }) {
  const t = useTranslations('result')
  const f = useFormat()
  const tone = {
    success: 'bg-mint',
    failed: 'bg-red',
    rejected: 'bg-red',
    expired: 'bg-yellow',
    cancelled: 'bg-yellow',
    pendingLong: 'bg-yellow',
    review: 'bg-blue',
    owned: 'bg-blue',
    confirming: '',
  }[outcome]
  const reason = o.payments.at(-1)?.failureReason
  const actions: [string, string, boolean?][] = {
    confirming: [],
    success: [
      [t('start'), `/learn/${o.courseSlug}`, true],
      [t('viewOrder'), `/account/orders/${o.id}`],
    ],
    pendingLong: [
      [t('viewOrders'), '/account/orders'],
      [t('home'), '/'],
    ],
    failed: [
      [t('tryAgain'), `/checkout/${o.courseSlug}`, true],
      [t('backToCourse'), `/courses/${o.courseSlug}`],
    ],
    cancelled: [
      [t('resume'), `/checkout/${o.courseSlug}`, true],
      [t('backToCourse'), `/courses/${o.courseSlug}`],
    ],
    rejected: [
      [t('tryAgain'), `/checkout/${o.courseSlug}`, true],
      [t('viewOrder'), `/account/orders/${o.id}`],
    ],
    review: [[t('viewOrders'), '/account/orders']],
    expired: [[t('startAgain'), `/checkout/${o.courseSlug}`, true]],
    owned: [[t('goToCourse'), `/learn/${o.courseSlug}`, true]],
  }[outcome] as [string, string, boolean?][]
  return (
    <div className="flex flex-col items-start gap-5" aria-live="polite">
      {outcome === 'confirming' ? (
        <div
          className="size-12 animate-spin rounded-full border-[5px] border-surface border-t-cta"
          aria-hidden
        />
      ) : (
        <div className={`flex size-16 items-center justify-center rule ${tone}`} aria-hidden>
          <Icon name={outcome === 'success' ? 'check' : 'alert'} size={32} />
        </div>
      )}
      <h1 className="text-3xl sm:text-5xl">{t(`${outcome}.title`)}</h1>
      <p className="max-w-[560px] text-base text-body">
        {t(`${outcome}.body`, {
          course: o.courseTitle,
          amount: f.money(o.totalAmount),
          no: o.orderNo,
        })}
      </p>
      {outcome === 'rejected' && reason && (
        <p className="max-w-[560px] text-base font-semibold">{t('rejected.reason', { reason })}</p>
      )}
      <div className="flex flex-wrap gap-2.5">
        {actions.map(([label, href, primary]) => (
          <ButtonLink key={href} href={href} variant={primary ? 'primary' : 'outline'}>
            {label}
          </ButtonLink>
        ))}
      </div>
    </div>
  )
}
