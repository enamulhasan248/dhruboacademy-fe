'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { Footer } from '@/components/shells/public-header'
import { footerOf, type HomePageContent, type Mode } from './home-page'
import { HomeSections, type HomeData } from './home-sections'

/** What the builder sends its preview frame (same origin only). */
export interface PreviewMessage {
  type: 'home-preview'
  content: HomePageContent
  data: HomeData
  sel: string | null
  theme: Mode
}
export const PREVIEW_READY = 'home-preview-ready'

/** Inside the preview iframe: draws the draft it is sent, in the chosen mode; not clickable. */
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
  const theme = m?.theme
  useEffect(() => {
    if (!theme) return
    document.documentElement.classList.toggle('dark', theme === 'dark')
    document.documentElement.classList.toggle('light', theme === 'light')
  }, [theme])
  const sel = m?.sel
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    document
      .querySelector(`[data-sec-id="${sel}"]`)
      ?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }, [sel, theme])
  if (!m) return null
  return (
    <div inert>
      <div className="mx-2.5 mt-4 sm:mx-7 sm:mt-5">
        <div className="mx-auto flex aspect-video max-w-page items-center justify-center rounded-[22px] border-2 border-dashed border-field text-sm text-muted">
          {t('heroPlaceholder')}
        </div>
      </div>
      <HomeSections content={m.content} data={m.data} hl={m.sel} />
      <div data-sec-id="footer">
        <Footer content={footerOf(m.content)} />
      </div>
    </div>
  )
}
