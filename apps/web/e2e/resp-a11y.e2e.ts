import fs from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { C, EVID, P, flushRateLimits, fx, settle, signIn } from './lib'

const save = (dir: string, name: string, data: unknown) => { fs.mkdirSync(`${EVID}/${dir}`, { recursive: true }); fs.writeFileSync(`${EVID}/${dir}/${name}.json`, JSON.stringify(data, null, 1)) }
test.beforeEach(async () => { await flushRateLimits() })
test.describe.configure({ mode: 'parallel' })

// KEY pages (frontend-spec K): who must be signed in to see them.
function keyPages() {
  const F = fx()
  return [
    ['W1-01 home', '/', ''], ['W1-02 catalog', '/courses', ''], ['W1-04 course', `/courses/${C.english.slug}`, ''], ['W1-08 register', '/register', ''], ['W1-11 login', '/login', ''],
    ['W1-18 checkout', `/checkout/${F.C_OTHER.slug}`, P.S1], ['W1-20 result', '/checkout/result?order=01a2381c-ac67-75cd-bcf2-4ba022e7ff7e', P.S1], ['W1-21 my learning', '/account', P.S1],
    ['W1-23 player', `/learn/${C.english.slug}/01a2381c-8b65-77c3-9886-b7bc1c4cf25a`, P.S1], ['W1-25 quiz', `/learn/${F.C_PAID.slug}/${F.Q_LIM.nodeId}`, P.CA1],
    ['W2-07 content', `/studio/courses/${F.C_PAID.id}/content`, P.CA1], ['W2-08 lesson editor', `/studio/courses/${F.C_PAID.id}/lessons/${F.C_PAID.lessonId}`, P.CA1], ['W2-11 quiz builder', `/studio/courses/${F.C_PAID.id}/quizzes/${F.Q_LIM.nodeId}`, P.CA1],
    ['W3-01 admin dash', '/admin', P.ADM], ['W3-03 users', '/admin/users', P.ADM], ['W3-04 create teacher', '/admin/teachers/new', P.ADM], ['W3-10 orders', '/admin/orders', P.ADM],
    ['W3-11 order detail', '/admin/orders/01a2381c-ac67-75cd-bcf2-4ba022e7ff7e', P.ADM], ['W3-12 payments', '/admin/payments', P.ADM], ['W3-18 refunds', '/admin/refunds', P.ADM], ['W3-19 analytics', '/admin/analytics', P.ADM],
  ] as const
}
const layout = (page: Page) => page.evaluate(() => {
  const hScroll = document.documentElement.scrollWidth > window.innerWidth + 1
  const small = [...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, [role=tab], summary')].filter((e) => {
    const r = (e as HTMLElement).getBoundingClientRect(); const cs = getComputedStyle(e as HTMLElement)
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !(e as HTMLElement).closest('.sr-only') && (r.height < 44 || r.width < 44)
  }).map((e) => `${(e as HTMLElement).tagName.toLowerCase()}:${((e as HTMLElement).innerText || (e as HTMLElement).getAttribute('aria-label') || '').trim().slice(0, 20)}`)
  return { hScroll, smallTargets: small.length, smallSample: small.slice(0, 6) }
})

for (const width of [390, 768, 1280])
  test(`RESP-01 KEY pages @${width}`, async ({ browser }) => {
    test.setTimeout(20 * 60_000)
    const grid: Record<string, unknown> = {}
    for (const [id, path, who] of keyPages()) for (const l of ['en', 'bn']) {
      await flushRateLimits()
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width === 390, hasTouch: width === 390 }); if (who) await signIn(ctx, who)
      const page = await ctx.newPage(); await page.goto(`/${l}${path}`); await settle(page)
      const r = await layout(page)
      grid[`${id} ${l}`] = width === 390 ? r : { hScroll: r.hScroll }
      if (l === 'en') await page.screenshot({ path: `${EVID}/resp/${width}-${id.split(' ')[0]}.png` }).catch(() => {})
      await ctx.close()
    }
    save('resp', `resp01-${width}`, grid)
    expect(Object.entries(grid).filter(([, v]) => (v as any).hScroll).map(([k]) => k)).toEqual([])
  })

test('RESP-02/03/05 breakpoints, phone patterns, 200 % zoom', async ({ browser }) => {
  const out: Record<string, unknown> = {}
  for (const w of [599, 600, 999, 1000]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } }); await signIn(ctx, P.ADM); const page = await ctx.newPage()
    for (const p of ['/en/courses', '/en/admin/orders', `/en/studio/courses/${C.english.id}`]) { await page.goto(p); await settle(page); out[`${w} ${p}`] = (await layout(page)).hScroll }
    await ctx.close()
  }
  const ph = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await signIn(ph, P.ADM); const page = await ph.newPage()
  await page.goto('/en/admin/orders'); await settle(page)
  out.adminTablePhone = await page.evaluate(() => { const t = document.querySelector('table'); if (!t) return 'no table'; const p = t.parentElement!; return { tableW: t.scrollWidth, wrapperOverflowX: getComputedStyle(p).overflowX, pageHScroll: document.documentElement.scrollWidth > innerWidth + 1 } })
  await page.goto(`/en/studio/courses/${C.english.id}`); await settle(page)
  out.studioNavPhone = await page.evaluate(() => { const nav = document.querySelector('aside, nav'); return nav ? { w: (nav as HTMLElement).getBoundingClientRect().width, h: (nav as HTMLElement).getBoundingClientRect().height } : null })
  await page.screenshot({ path: `${EVID}/resp/phone-studio.png` })
  // 200 % zoom at 1280 = 640 CSS px
  const z = await browser.newContext({ viewport: { width: 640, height: 450 }, deviceScaleFactor: 2 }); await signIn(z, P.S1); const zp = await z.newPage()
  for (const p of ['/en', `/en/courses/${C.english.slug}`, '/en/account', `/en/checkout/${fx().C_OTHER.slug}`]) { await zp.goto(p); await settle(zp); out[`zoom200 ${p}`] = (await layout(zp)).hScroll }
  save('resp', 'resp02-05', out)
  expect(Object.entries(out).filter(([k, v]) => /^(\d|zoom)/.test(k) && v === true).map(([k]) => k)).toEqual([])
})

test('RESP-04 mobile WebKit: checkout, player, quiz @mobile', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'mobile-webkit', 'webkit only')
  const F = fx(); const out: Record<string, unknown> = {}
  await signIn(context, P.S1)
  for (const [k, p] of [['checkout', `/en/checkout/${F.C_OTHER.slug}`], ['player', `/en/learn/${C.english.slug}/01a2381c-8b65-77c3-9886-b7bc1c4cf25a`], ['course', `/en/courses/${C.english.slug}`]]) {
    await page.goto(p); await settle(page)
    out[k] = { h1: await page.locator('h1').first().innerText().catch(() => null), hScroll: (await layout(page)).hScroll, payBtn: await page.getByRole('button', { name: /Pay with/ }).count() }
    await page.screenshot({ path: `${EVID}/resp/webkit-${k}.png` })
  }
  save('resp', 'resp04-webkit', out)
  expect((out.checkout as any).payBtn).toBe(1)
})

test('A11Y-01 axe on KEY pages en+bn', async ({ browser }) => {
  test.setTimeout(20 * 60_000)
  const res: Record<string, unknown> = {}
  for (const [id, path, who] of keyPages()) for (const l of ['en', 'bn']) {
    await flushRateLimits()
    const ctx = await browser.newContext(); if (who) await signIn(ctx, who)
    const page = await ctx.newPage(); await page.goto(`/${l}${path}`); await settle(page)
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    res[`${id} ${l}`] = bad.map((v) => `${v.impact} ${v.id} ×${v.nodes.length}: ${v.nodes[0]?.target?.join(' ')}`)
    await ctx.close()
  }
  save('a11y', 'a11y01', res)
  expect(Object.values(res).flat()).toEqual([])
})

test('A11Y-02/03/04/05/09/10 keyboard, focus, dialogs, forms, media, motion', async ({ browser }) => {
  const out: Record<string, unknown> = {}
  const ctx = await browser.newContext({ reducedMotion: 'reduce' }); await signIn(ctx, P.S1); const page = await ctx.newPage()
  await page.goto('/en/courses'); await settle(page)
  await page.keyboard.press('Tab'); out.firstTab = await page.evaluate(() => (document.activeElement as HTMLElement)?.innerText?.trim().slice(0, 30))
  const rings: string[] = []
  for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); rings.push(await page.evaluate(() => { const e = document.activeElement as HTMLElement; const cs = getComputedStyle(e); return `${e.tagName}:${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}|${cs.boxShadow.slice(0, 30)}` })) }
  out.focusRings = rings
  // menu: Esc closes and focus returns
  const btn = page.getByRole('button', { name: 'Account menu' }).first(); await btn.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  out.menuOpen = await btn.getAttribute('aria-expanded'); await page.keyboard.press('Escape'); await page.waitForTimeout(300)
  out.menuAfterEsc = await btn.getAttribute('aria-expanded'); out.focusBack = await page.evaluate(() => (document.activeElement as HTMLElement)?.getAttribute('aria-label'))
  // forms: aria-invalid + describedby after a server error
  const anon = await browser.newContext(); const lp = await anon.newPage(); await lp.goto('/en/register'); await settle(lp)
  await lp.getByLabel('Full name').fill('QA'); await lp.getByLabel('Email').fill(`qa.a11y.${Date.now()}@email.com`); await lp.locator('input[type=password]').first().fill('password123'); await lp.getByRole('checkbox').first().check()
  await lp.locator('main form button[type=submit]').click(); await lp.waitForTimeout(2000)
  out.formError = await lp.locator('input[type=password]').first().evaluate((e) => ({ invalid: e.getAttribute('aria-invalid'), describedby: e.getAttribute('aria-describedby'), text: e.getAttribute('aria-describedby') ? document.getElementById(e.getAttribute('aria-describedby')!.split(' ')[0])?.textContent : null }))
  // media alt / video controls
  await page.goto(`/en/learn/${fx().C_PAID.slug}/${fx().C_PAID.kinds.VIDEO.nodeId}`); await settle(page)
  out.thumbAlts = await (async () => { await page.goto('/en/courses'); await settle(page); return page.locator('main img').evaluateAll((imgs) => imgs.map((i) => i.getAttribute('alt')).slice(0, 5)) })()
  out.reducedMotionAnimations = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)
  out.skipLink = await page.locator('a[href="#main"]').count()
  save('a11y', 'a11y02-10', out)
  expect(out.menuAfterEsc).toBe('false'); expect(out.skipLink).toBeGreaterThan(0)
})
