'use client'

import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { toast } from 'sonner'
import { updateCourse, type StudioCourse } from '@/lib/api/endpoints/studio'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { Button } from '@/components/ui/button'
import { Banner, Card } from '@/components/ui/display'
import { TextField } from '@/components/ui/form'

/** Course price (0 = free, 1–9 refused): course admins in the studio, admins on the admin course page. */
export function PriceForm({
  course,
  canEdit,
  onSaved,
}: {
  course: StudioCourse
  canEdit: boolean
  onSaved: (c: StudioCourse) => unknown
}) {
  const t = useTranslations('studio.pricing')
  const errorMessage = useErrorMessage()
  const [price, setPrice] = useState(String(Number(course.price)))
  const save = useMutation({
    mutationFn: () =>
      updateCourse(course.id, { lockVersion: course.lockVersion, price: Number(price) }),
    onSuccess: (c) => (toast.success(t('saved')), onSaved(c)),
  })
  const n = Number(price)
  const local = price !== '' && n > 0 && n < 10
  return (
    <Card as="section">
      <h2 className="text-base">{t('price')}</h2>
      <form
        className="flex flex-wrap items-end gap-2.5"
        onSubmit={(e) => {
          e.preventDefault()
          if (!local) save.mutate()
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
          disabled={!canEdit}
          required
          error={local ? t('min') : null}
        />
        {canEdit && (
          <Button type="submit" variant="primary" pending={save.isPending}>
            {t('savePrice')}
          </Button>
        )}
      </form>
      <p className="text-sm text-muted">{t('hint')}</p>
      {save.isError && <Banner tone="error">{errorMessage(save.error)}</Banner>}
    </Card>
  )
}
