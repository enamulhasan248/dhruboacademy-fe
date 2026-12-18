'use client'

import { useCan } from '@/lib/auth/use-can'
import { Can } from '@/components/auth/can'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  courseCoupons,
  createCoupon,
  updateCoupon,
  updateCourse,
  type Coupon,
} from '@/lib/api/endpoints/studio'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { Button } from '@/components/ui/button'
import { Banner, Card } from '@/components/ui/display'
import { ConfirmDialog } from '@/components/ui/dialog'
import { TextField } from '@/components/ui/form'
import { QueryView } from '@/components/ui/query-view'
import { CourseAdminOnly } from '@/features/studio/admin-only'
import { CouponForm, CouponTable } from '@/features/studio/coupon-form'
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
  const [price, setPrice] = useState(String(Number(course!.price)))
  const [raise, setRaise] = useState<Coupon | null>(null)
  const [limit, setLimit] = useState('')
  const coupons = useQuery({
    queryKey: ['studio', 'coupons', id],
    queryFn: () => courseCoupons(id),
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['studio', 'coupons', id] })
  const savePrice = useMutation({
    mutationFn: () => updateCourse(id, { lockVersion: course!.lockVersion, price: Number(price) }),
    onSuccess: (c) => (qc.setQueryData(['studio', 'course', id], c), toast.success(t('saved'))),
  })
  const toggle = useMutation({
    mutationFn: (c: Coupon) => updateCoupon(c.id, { isActive: !c.isActive }),
    onSuccess: (_, c) => (toast.success(t(c.isActive ? 'pausedToast' : 'resumedToast')), refresh()),
    onError: (e) => toast.error(errorMessage(e)),
  })
  const n = Number(price)
  const local = price !== '' && n > 0 && n < 10
  return (
    <div className="flex flex-col gap-4">
      <Card as="section">
        <h2 className="text-base">{t('price')}</h2>
        <form
          className="flex flex-wrap items-end gap-2.5"
          onSubmit={(e) => {
            e.preventDefault()
            if (!local) savePrice.mutate()
          }}
        >
          <TextField
            wrap="w-44"
            type="number"
            min={0}
            max={500000}
            step="0.01"
            label={t('priceLabel')}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            disabled={!can('studio.pricing.setPrice')}
            required
            error={local ? t('min') : null}
          />
          <Can perm="studio.pricing.setPrice">
            <Button type="submit" variant="primary" pending={savePrice.isPending}>
              {t('savePrice')}
            </Button>
          </Can>
        </form>
        <p className="text-[12px] text-muted">{t('hint')}</p>
        {savePrice.isError && <Banner tone="error">{errorMessage(savePrice.error)}</Banner>}
      </Card>
      <h2 className="text-lg sm:text-[20px]">{t('coupons')}</h2>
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
