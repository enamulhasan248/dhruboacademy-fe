'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { Link } from '@/i18n/navigation'
import { Icon } from '@/components/ui/icon'
import type { ShownSlide } from './carousel'

/**
 * W1-01 hero carousel: image-only slides, each opens the link the admin set. Moves every `interval`
 * seconds; dots to switch, swipe on phones, arrow keys, pauses while pointed at or focused, and never
 * moves by itself for people who prefer reduced motion. `preview` (W3-31) makes slides inert.
 */
export function HeroCarousel({
  slides,
  interval,
  preview,
}: {
  slides: ShownSlide[]
  interval: number
  preview?: boolean
}) {
  const t = useTranslations('home.carousel')
  const n = slides.length
  const [i, setI] = useState(0)
  const [hold, setHold] = useState(false)
  const [dx, setDx] = useState(0)
  const drag = useRef<number | null>(null)
  const moved = useRef(false)
  const cur = Math.min(i, Math.max(n - 1, 0))
  const go = (k: number) => setI(((k % n) + n) % n)

  useEffect(() => {
    if (hold || n < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setTimeout(() => setI((x) => (x + 1) % n), interval * 1000)
    return () => clearTimeout(id)
  }, [cur, hold, n, interval])

  if (!n) return null
  return (
    <section
      aria-roledescription="carousel"
      aria-label={t('label')}
      className="group relative"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={() => setHold(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(cur + 1)
        if (e.key === 'ArrowLeft') go(cur - 1)
      }}
    >
      <div
        className="touch-pan-y overflow-hidden rounded-[18px] border border-glass-edge bg-surface shadow-lift sm:rounded-3xl dark:border-[rgb(52_211_153/0.3)]"
        onPointerDown={(e) => {
          drag.current = e.clientX
          moved.current = false
        }}
        onPointerMove={(e) => {
          if (drag.current == null) return
          const x = e.clientX - drag.current
          if (Math.abs(x) > 6) moved.current = true
          setDx(x)
        }}
        onPointerUp={() => {
          if (drag.current == null) return
          if (dx < -60) go(cur + 1)
          else if (dx > 60) go(cur - 1)
          drag.current = null
          setDx(0)
        }}
        onPointerLeave={() => {
          drag.current = null
          setDx(0)
        }}
      >
        <div
          className="flex"
          style={{
            transform: `translateX(calc(${-cur * 100}% + ${dx}px))`,
            transition: dx ? 'none' : 'transform .85s cubic-bezier(.2,.7,.2,1)',
          }}
        >
          {slides.map((s, k) => {
            const img = (
              <>
                {/* eslint-disable @next/next/no-img-element -- admin-uploaded images via the API redirect (D-043) */}
                <img
                  src={s.light}
                  alt={s.alt}
                  draggable={false}
                  className="size-full object-cover select-none dark:hidden"
                />
                <img
                  src={s.dark}
                  alt={s.alt}
                  draggable={false}
                  className="hidden size-full object-cover select-none dark:block"
                />
                {/* eslint-enable @next/next/no-img-element */}
              </>
            )
            const props = {
              'aria-roledescription': 'slide',
              'aria-label': t('slideOf', { n: k + 1, total: n, alt: s.alt }),
              'aria-hidden': k !== cur || undefined,
              tabIndex: k === cur ? 0 : -1,
              draggable: false,
              className: 'block aspect-video w-full shrink-0 overflow-hidden',
              onClick: (e: React.MouseEvent) => {
                if (preview || moved.current) e.preventDefault()
              },
            }
            return s.external ? (
              <a key={s.id} href={s.href} target="_blank" rel="noopener noreferrer" {...props}>
                {img}
              </a>
            ) : (
              <Link key={s.id} href={s.href} {...props}>
                {img}
              </Link>
            )
          })}
        </div>
      </div>
      {n > 1 && (
        <>
          {(['back', 'arrow'] as const).map((icon, side) => (
            <button
              key={icon}
              type="button"
              aria-label={side ? t('next') : t('previous')}
              onClick={() => go(cur + (side ? 1 : -1))}
              className={`absolute top-1/2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-glass-hover text-ink opacity-0 shadow-glass backdrop-blur-md transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:flex ${side ? 'right-3' : 'left-3'}`}
            >
              <Icon name={icon} size={18} />
            </button>
          ))}
          <div role="group" aria-label={t('choose')} className="mt-4 flex justify-center gap-2.5">
            {slides.map((s, k) => (
              <button
                key={s.id}
                type="button"
                aria-label={t('slideOf', { n: k + 1, total: n, alt: s.alt })}
                aria-current={k === cur || undefined}
                onClick={() => go(k)}
                className={`h-2.5 rounded-full transition-[width,background-color] duration-500 ${k === cur ? 'w-[30px] bg-cta dark:bg-[#34d399]' : 'w-2.5 bg-ink/20 dark:bg-[rgb(148_163_184/0.35)]'}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
