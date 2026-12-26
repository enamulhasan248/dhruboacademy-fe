'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from '@/i18n/navigation'
import {
  sendEvents,
  touch,
  type AnalyticsEvent,
  type EventName,
} from '@/lib/api/endpoints/analytics'

// X-06 attribution + #2/#3 engagement (Arch "Frontend ↔ backend"): first-party anon_id cookie, a UTM touch
// per visit, page_view / page_leave with visible-tab milliseconds.
const COOKIE = 'anon_id'
const ONE_YEAR = 60 * 60 * 24 * 365

export function anonId(): string {
  const found = document.cookie.match(/(?:^|; )anon_id=([0-9a-f-]{36})/)?.[1]
  if (found) return found
  const id = crypto.randomUUID()
  document.cookie = `${COOKIE}=${id}; path=/; max-age=${ONE_YEAR}; samesite=lax`
  return id
}

export function track(
  name: EventName,
  extra: Omit<AnalyticsEvent, 'eventUid' | 'name' | 'anonId'> = {},
) {
  sendEvents([
    {
      eventUid: crypto.randomUUID(),
      name,
      anonId: anonId(),
      occurredAt: new Date().toISOString(),
      pagePath: location.pathname,
      ...extra,
    },
  ]).catch(() => undefined) // analytics never breaks the page
}

const UTM = {
  utm_source: 'utmSource',
  utm_medium: 'utmMedium',
  utm_campaign: 'utmCampaign',
  utm_content: 'utmContent',
  utm_term: 'utmTerm',
  fbclid: 'fbclid',
  gclid: 'gclid',
  ttclid: 'ttclid',
} as const

/** Mounted once in the root providers. */
export function AnalyticsTracker() {
  const pathname = usePathname()
  const visible = useRef({ since: 0, total: 0 })

  // One touch per browser session, plus whenever the URL carries campaign tags.
  useEffect(() => {
    const q = new URLSearchParams(location.search)
    const tagged = Object.keys(UTM).some((k) => q.has(k))
    try {
      if (!tagged && sessionStorage.getItem('touched')) return
      sessionStorage.setItem('touched', '1')
    } catch {
      // private mode: still send the touch
    }
    const body: Record<string, string> = { anonId: anonId(), landingPath: location.pathname }
    for (const [k, v] of Object.entries(UTM)) {
      const value = q.get(k)
      if (value) body[v] = value.slice(0, k.endsWith('clid') ? 255 : 150) // a cut-off ad click id is useless
    }
    if (document.referrer && !document.referrer.startsWith(location.origin))
      body.referrer = document.referrer.slice(0, 1000)
    touch(body as never).catch(() => undefined)
  }, [])

  // page_view on every route; page_leave with engaged time when the route changes or the tab hides.
  useEffect(() => {
    // Engagement metrics (#2, #3) are about the public site; studio and admin screens are not counted.
    if (/^\/(studio|admin)(\/|$)/.test(pathname)) return
    const v = visible.current
    v.since = document.visibilityState === 'visible' ? Date.now() : 0
    v.total = 0
    track('page_view')
    const pause = () => {
      if (v.since) v.total += Date.now() - v.since
      v.since = 0
    }
    const leave = () => {
      pause()
      if (v.total > 0) track('page_leave', { engagedMs: Math.min(v.total, 86_400_000) })
      v.total = 0
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') leave()
      else v.since = Date.now()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      leave()
    }
  }, [pathname])

  return null
}
