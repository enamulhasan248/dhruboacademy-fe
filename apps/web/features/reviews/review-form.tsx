'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { useState } from 'react'
import { myReview, saveReview } from '@/lib/api/endpoints/community'
import { isApiError } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { Button } from '@/components/ui/button'
import { Banner, Card } from '@/components/ui/display'
import { TextArea } from '@/components/ui/form'
import { Stars } from './review-card'

/** Enrolled students rate the course (Brief Q3): one review each, final once sent. */
export function ReviewForm({ courseId }: { courseId: string }) {
  const t = useTranslations('reviews')
  const q = useQuery({ queryKey: ['reviews', 'mine', courseId], queryFn: () => myReview(courseId) })
  if (q.isPending || q.isError) return null
  if (!q.data) return <Form courseId={courseId} />
  return (
    <Card as="section">
      <h2 className="text-base">{t('yours')}</h2>
      <Stars value={q.data.rating} label={t('stars', { n: q.data.rating })} />
      {q.data.body && <p className="whitespace-pre-line">{q.data.body}</p>}
    </Card>
  )
}

function Form({ courseId }: { courseId: string }) {
  const t = useTranslations('reviews')
  const errorMessage = useErrorMessage()
  const qc = useQueryClient()
  const [rating, setRating] = useState(0)
  const [body, setBody] = useState('')
  const m = useMutation({
    mutationFn: () => saveReview(courseId, { rating, body: body.trim() || undefined }),
    onSuccess: (r) => (
      toast.success(t('savedToast')),
      qc.setQueryData(['reviews', 'mine', courseId], r)
    ),
    // Already sent from another tab: load that review in place of the form.
    onError: (e) =>
      isApiError(e) &&
      e.code === 'DUPLICATE' &&
      qc.invalidateQueries({ queryKey: ['reviews', 'mine', courseId] }),
  })
  return (
    <Card as="section">
      <h2 className="text-base">{t('write')}</h2>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (rating) m.mutate()
        }}
      >
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-bold">{t('ratingLabel')}</legend>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <label
                key={n}
                className="cursor-pointer text-3xl leading-none has-focus-visible:outline-2 has-focus-visible:outline-ink"
              >
                <input
                  type="radio"
                  name="rating"
                  value={n}
                  checked={rating === n}
                  onChange={() => setRating(n)}
                  className="sr-only"
                  aria-label={t('stars', { n })}
                />
                <span aria-hidden className={n <= rating ? 'text-ink' : 'text-hairline'}>
                  ★
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <TextArea
          label={t('bodyLabel')}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={2000}
          rows={3}
        />
        <p className="text-sm text-muted">{t('once')}</p>
        {m.isError && <Banner tone="error">{errorMessage(m.error)}</Banner>}
        <div>
          <Button
            type="submit"
            size="sm"
            variant="primary"
            disabled={!rating}
            pending={m.isPending}
          >
            {t('submit')}
          </Button>
        </div>
      </form>
    </Card>
  )
}
