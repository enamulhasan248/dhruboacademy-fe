import type * as Pixel from './meta-pixel'

// Each test gets a fresh module: the pixel keeps its state for the life of the page.
let pixel: typeof Pixel
const go = (path: string) => window.history.pushState({}, '', path)
/** What Meta's script would find waiting for it. */
const calls = () => (window.fbq?.queue ?? []).map((a) => Array.from(a))
const names = () => calls().flatMap((c) => (c[0] === 'track' ? [c[1]] : []))

beforeEach(() => {
  jest.resetModules()
  delete window.fbq
  document.head.innerHTML = '<script></script>'
  go('/en/courses/physics')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  pixel = require('./meta-pixel')
})

it('loads once, turns Meta’s own automatic events off, and sends early events after the first PageView', () => {
  pixel.pixelEvent('ViewContent', { value: 100 }, 'e1')
  expect(window.fbq).toBeUndefined()
  pixel.pixelPageView('911')
  pixel.pixelPageView('911')
  expect(calls()).toEqual([
    ['set', 'autoConfig', false, '911'],
    ['init', '911'],
    ['track', 'PageView', {}],
    ['track', 'ViewContent', { value: 100 }, { eventID: 'e1' }],
    ['track', 'PageView', {}],
  ])
  expect(window.fbq?.disablePushState).toBe(true)
  expect(window.fbq?.allowDuplicatePageViews).toBe(true)
  expect(document.querySelectorAll('script[src*="connect.facebook.net"]')).toHaveLength(1)
})

it.each([
  '/en/admin/users',
  '/en/studio',
  '/en/account/orders',
  '/en/learn/x/y',
  '/en/reset?token=s',
  '/en/verify?token=s',
  '/en/first-login?token=s',
])('sends nothing from %s, and does not even load there', (path) => {
  go(path)
  pixel.pixelPageView('911')
  pixel.pixelEvent('Lead')
  expect(window.fbq).toBeUndefined()
  go('/en/login')
  pixel.pixelPageView('911')
  expect(names()).toEqual(['PageView'])
})

it('tracking off: nothing loads and nothing piles up', () => {
  pixel.pixelEvent('ViewContent')
  pixel.pixelPageView(null)
  pixel.pixelEvent('Lead')
  expect(window.fbq).toBeUndefined()
})
