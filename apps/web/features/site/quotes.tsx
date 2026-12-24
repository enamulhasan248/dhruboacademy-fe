'use client'

import { useTranslations } from 'next-intl'
import { useState, type CSSProperties } from 'react'
import { Stars } from '@/features/reviews/review-card'
import type { HomeData } from './home-sections'

/** One review at a time, set large; the names under it choose which. */
export function Quotes({ reviews }: { reviews: HomeData['autoReviews'] }) {
  const t = useTranslations('reviews')
  const h = useTranslations('home')
  const [id, setId] = useState(reviews[0]!.id)
  const r = reviews.find((x) => x.id === id) ?? reviews[0]!
  return (
    <div className="flex flex-col items-center gap-10 text-center">
      <figure className="flex flex-col items-center gap-5" aria-live="polite">
        <Stars
          value={r.rating}
          label={t('stars', { n: r.rating })}
          className="text-(--amber) [&_svg]:size-[22px]"
        />
        <blockquote key={r.id} className="quote">
          {(r.body ?? '').split(/\s+/).map((w, i) => (
            <span key={i} style={{ '--i': i } as CSSProperties}>
              {w}{' '}
            </span>
          ))}
        </blockquote>
        <figcaption className="text-[17px] text-body">
          <b className="font-bold text-ink">{r.author.fullName}</b>, {r.course.title}
        </figcaption>
      </figure>
      {reviews.length > 1 && (
        <div role="group" aria-label={h('chooseReview')} className="subjects small">
          {reviews.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={x.id === r.id}
              onClick={() => setId(x.id)}
            >
              {x.author.fullName}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
