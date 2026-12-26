'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { Footer } from '@/components/shells/public-header'
import { footerOf, type HomePageContent } from './home-page'
import { HomeSections, type HomeData } from './home-sections'
import { Closing, Headline } from './home-text'
import './sky.css'

/** What the builder sends its preview frame (same origin only). */
export interface PreviewMessage {
  type: 'home-preview'
  content: HomePageContent
  data: HomeData
  sel: string | null
}
export const PREVIEW_READY = 'home-preview-ready'

/** Inside the preview iframe: draws the draft it is sent, not clickable. */
export function HomePreviewFrame() {
  const t = useTranslations('admin.homePage')
  const [m, setM] = useState<PreviewMessage | null>(null)
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (
        e.origin === location.origin &&
        e.source === window.parent &&
        e.data?.type === 'home-preview'
      )
        setM(e.data as PreviewMessage)
    }
    addEventListener('message', on)
    window.parent.postMessage({ type: PREVIEW_READY }, location.origin)
    return () => removeEventListener('message', on)
  }, [])
  const sel = m?.sel
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    document
      .querySelector(`[data-sec-id="${sel}"]`)
      ?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }, [sel])
  if (!m) return null
  return (
    <div inert>
      <div className="sky">
        <section data-sec-id="hero" className="hero">
          <Headline hero={m.content.hero} />
          {m.content.hero.body && (
            <div className="hero-offer">
              <p className="clear">{m.content.hero.body}</p>
            </div>
          )}
          {/* Tells the headline that slides follow, so it takes its usual size. */}
          <div className="hero-slides" />
        </section>
        <div className="mx-auto my-5 flex aspect-[3/1] w-full max-w-page items-center justify-center rounded-lg border-2 border-dashed border-field text-sm text-muted">
          {t('heroPlaceholder')}
        </div>
        <HomeSections content={m.content} data={m.data} hl={m.sel} all />
        <Closing content={m.content} />
      </div>
      <div data-sec-id="footer">
        <Footer content={footerOf(m.content)} />
      </div>
    </div>
  )
}
