'use client'

import { useTranslations } from 'next-intl'
import { useState, type CSSProperties } from 'react'
import { PauseButton } from '@/components/kit/pause-button'
import { Stars } from '@/features/reviews/review-card'
import type { HomeData } from './home-sections'
import { rowsOf } from './review-rows'

/**
 * Up to three rows of reviews drifting from right to left, blurred as they come in and go out (sky.css). They stop
 * while pointed at or by the button; with reduced motion they stand still, each shown once.
 */
export function Quotes({ reviews }: { reviews: HomeData['autoReviews'] }) {
  const t = useTranslations('reviews')
  const h = useTranslations('home')
  const [paused, setPaused] = useState(false)
  const moving = reviews.length > 1
  return (
    <div className="flex flex-col items-center gap-6">
      <div
        className="reviews bleed"
        data-moving={moving || undefined}
        data-paused={paused || undefined}
      >
        <div className="review-rows">
          {rowsOf(reviews).map(({ items, once }, row) => (
            <ul key={row} style={{ '--time': `${items.length * 5.5}s` } as CSSProperties}>
              {items.map((r, i) => (
                <li
                  key={i}
                  aria-hidden={i >= once || undefined}
                  style={{ '--chars': r.body?.length ?? 0 } as CSSProperties}
                >
                  <figure className="flex flex-col gap-3">
                    <Stars
                      value={r.rating}
                      label={t('stars', { n: r.rating })}
                      className="text-amber [&_svg]:size-4"
                    />
                    <blockquote className="line-clamp-8 text-xl leading-snug font-medium text-pretty @3xl:line-clamp-5 @3xl:text-2xl">
                      {r.body}
                    </blockquote>
                    <figcaption className="text-base text-body">
                      <b className="block font-semibold text-ink">{r.author.fullName}</b>
                      {r.course.title}
                    </figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          ))}
        </div>
        {moving &&
          [0, 1].map((side) => (
            <span key={side} aria-hidden className="haze">
              <i />
              <i />
              <i />
            </span>
          ))}
      </div>
      {moving && (
        <PauseButton
          paused={paused}
          onToggle={() => setPaused(!paused)}
          pause={h('pauseReviews')}
          play={h('playReviews')}
        />
      )}
    </div>
  )
}
