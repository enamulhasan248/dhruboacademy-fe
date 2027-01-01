'use client'

import { useCan } from '@/lib/auth/use-can'
import { Can } from '@/components/auth/can'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { courseCoupons, createCoupon, updateCoupon, type Coupon } from '@/lib/api/endpoints/studio'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { ConfirmDialog } from '@/components/ui/dialog'
import { TextField } from '@/components/ui/form'
import { QueryView } from '@/components/ui/query-view'
import { CourseAdminOnly } from '@/features/studio/admin-only'
import { CouponForm, CouponTable } from '@/features/studio/coupon-form'
import { PriceForm } from '@/features/studio/price-form'
import { useWorkspace } from '@/features/studio/use-workspace'

/** W2-15: price (0 = free, 1–9 refused) and this course's coupons. */
export default function PricingPage() {
  return (
    <CourseAdminOnly>
      <Pricing />
    </CourseAdminOnly>
  )
}

function Pricing() {
  const t = useTranslations('studio.pricing')
  const { can } = useCan()
  const errorMessage = useErrorMessage()
  const { id, course } = useWorkspace()
  const qc = useQueryClient()
  const [raise, setRaise] = useState<Coupon | null>(null)
  const [limit, setLimit] = useState('')
  const coupons = useQuery({
    queryKey: ['studio', 'coupons', id],
    queryFn: () => courseCoupons(id),
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['studio', 'coupons', id] })
  const toggle = useMutation({
    mutationFn: (c: Coupon) => updateCoupon(c.id, { isActive: !c.isActive }),
    onSuccess: (_, c) => (toast.success(t(c.isActive ? 'pausedToast' : 'resumedToast')), refresh()),
    onError: (e) => toast.error(errorMessage(e)),
  })
  return (
    <div className="flex flex-col gap-4">
      <PriceForm
        course={course!}
        canEdit={can('studio.pricing.setPrice')}
        onSaved={(c) => qc.setQueryData(['studio', 'course', id], c)}
      />
      <h2 className="text-lg sm:text-xl">{t('coupons')}</h2>
      <QueryView query={coupons}>
        {(rows) => (
          <CouponTable
            coupons={rows}
            onToggle={can('studio.pricing.update') ? (c) => toggle.mutate(c) : undefined}
            onRaise={
              can('studio.pricing.update')
                ? (c) => (setRaise(c), setLimit(String((c.maxRedemptions ?? 0) + 10)))
                : undefined
            }
          />
        )}
      </QueryView>
      <Can perm="studio.pricing.create">
        <CouponForm onCreate={async (c) => (await createCoupon(id, c), refresh())} />
      </Can>
      <ConfirmDialog
        open={!!raise}
        onClose={() => setRaise(null)}
        title={t('raiseTitle', { code: raise?.code ?? '' })}
        onConfirm={async () => {
          await updateCoupon(raise!.id, { maxRedemptions: Number(limit) })
          await refresh()
        }}
      >
        <TextField
          type="number"
          min={(raise?.activeRedemptions ?? 0) || 1}
          label={t('newLimit')}
          value={limit}
          onChange={(e) => setLimit(e.target.value)}
        />
      </ConfirmDialog>
    </div>
  )
}
