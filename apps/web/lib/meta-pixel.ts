// Meta Pixel (D-060). The Pixel ID comes from Admin → Meta & Google; without one nothing loads.
// The API sends the same signup / lead events from the server with the same event id, so Meta counts them once.

interface Fbq {
  (...args: unknown[]): void
  callMethod?: (...args: unknown[]) => void
  queue: ArrayLike<unknown>[]
  push: unknown
  loaded: boolean
  version: string
  disablePushState: boolean
  allowDuplicatePageViews: boolean
}
declare global {
  interface Window {
    fbq?: Fbq
    _fbq?: Fbq
  }
}

export type PixelEventName =
  | 'PageView'
  | 'ViewContent'
  | 'Lead'
  | 'CompleteRegistration'
  | 'InitiateCheckout'
  | 'AddPaymentInfo'
export type PixelParams = Record<string, string | number | string[]>

/** Staff and signed-in screens, and links that carry a secret token: Meta would receive the full address. */
const PRIVATE =
  /^\/[a-z]{2}\/(admin|studio|account|learn|reset|verify|forgot|first-login|suspended|home-preview)(\/|$)/

/** undefined = not known yet (events wait), null = tracking is off. */
let pixelId: string | null | undefined
let waiting: [PixelEventName, PixelParams?, string?][] = []

/** Meta's standard loader, typed. */
function load(id: string): Fbq {
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args)
    else fbq.queue.push(args)
  } as Fbq
  fbq.push = fbq
  fbq.loaded = true
  fbq.version = '2.0'
  fbq.queue = []
  // We send PageView ourselves on every route; Meta's own would also fire on the private pages.
  fbq.disablePushState = true
  // Without this Meta's script drops every PageView after the first: it doesn't see our route changes as new pages.
  fbq.allowDuplicatePageViews = true
  window.fbq = window._fbq = fbq
  const s = document.createElement('script')
  s.async = true
  s.src = 'https://connect.facebook.net/en_US/fbevents.js'
  document.head.appendChild(s)
  fbq('set', 'autoConfig', false, id) // no automatic button or form events
  fbq('init', id)
  return fbq
}

export function pixelEvent(name: PixelEventName, params: PixelParams = {}, eventId?: string) {
  if (pixelId === null || PRIVATE.test(location.pathname)) return
  if (pixelId === undefined) {
    waiting.push([name, params, eventId])
    return
  }
  const fbq = window.fbq ?? load(pixelId)
  if (eventId) fbq('track', name, params, { eventID: eventId })
  else fbq('track', name, params)
}

/** Every route change; the first call also releases the events that fired before the Pixel ID was known. */
export function pixelPageView(id: string | null) {
  pixelId = id
  pixelEvent('PageView')
  const early = waiting
  waiting = []
  early.forEach((e) => pixelEvent(...e))
}

/** The parameters Meta uses to tell courses apart; ids match the server's events. */
export const coursePixel = (c: { id: string; title: string; price: string | number }) => ({
  content_ids: [c.id],
  content_name: c.title,
  content_type: 'product',
  value: Number(c.price),
  currency: 'BDT',
})
