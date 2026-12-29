'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { myOrders, type OrderSummary } from '@/lib/api/endpoints/commerce'
import { useSession } from '@/lib/auth/session'
import { ButtonLink } from '@/components/ui/button'
import { Banner } from '@/components/ui/display'
import { useOwned } from '@/features/catalog/use-owned'
import { inReview } from './outcome'

/** The student's open orders; visitors and staff have none, so nothing is asked for them. */
export function usePendingOrders(): OrderSummary[] {
  const { user } = useSession()
  const q = useQuery({
    queryKey: ['commerce', 'myOrders', { status: 'PENDING' }],
    queryFn: () => myOrders({ status: 'PENDING', pageSize: 50 }),
    enabled: user?.role === 'STUDENT',
  })
  return q.data?.items ?? []
}

/**
 * Orders paid for and waiting for an admin; none while the answer is loading or failed. Not those of a course the
 * student has already (an admin gave access meanwhile): nothing is still to come.
 */
export function useInReview(): OrderSummary[] {
  const owned = useOwned()
  return usePendingOrders().filter(
    (o) => inReview(o.status, o.paymentStatus) && owned.get(o.courseId)?.status !== 'ACTIVE',
  )
}

/** One message per waiting order. */
export function InReviewNotes({ orders }: { orders: OrderSummary[] }) {
  const t = useTranslations('checkout')
  return orders.map((o) => (
    <Banner
      key={o.id}
      tone="info"
      actions={
        <ButtonLink size="sm" variant="dark" href={`/account/orders/${o.id}`}>
          {t('seeStatus')}
        </ButtonLink>
      }
    >
      <b className="block text-base">{o.courseTitle}</b>
      {t('underReview', { no: o.orderNo })}
    </Banner>
  ))
}
