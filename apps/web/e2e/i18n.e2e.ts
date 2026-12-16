import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from '@playwright/test'
import { C, EVID, P, call, flushRateLimits, fx, login, settle, shows404, signIn } from './lib'

const OUT = `${EVID}/i18n`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.beforeEach(async () => { await flushRateLimits() })

const PAGES = ['/', '/courses', `/courses/${C.english.slug}`, '/teachers', '/about', '/contact', '/search?q=zzzz', '/login', '/register', '/forgot',
  '/account', '/account/orders', '/account/orders/01a2381c-ac67-75cd-bcf2-4ba022e7ff7e', '/account/profile', `/learn/${C.english.slug}`, `/learn/${C.english.slug}/01a2381c-8b65-77c3-9886-b7bc1c4cf25a`,
  '/studio', '/studio/courses', `/studio/courses/${C.english.id}/content`, `/studio/courses/${C.english.id}/team`, '/studio/earnings',
  '/admin', '/admin/users', '/admin/orders', '/admin/payments', '/admin/settings', '/admin/analytics', '/admin/jobs']
// Latin words that are allowed on /bn: brand, product names, data (course titles, names, emails, codes, currency).
const ALLOW = /^(Shikhi|SSLCommerz|BDT|EN|PDF|ORD|Gmail|Outlook|Yahoo|Google|Facebook|Tiptap|bKash|Nagad|Rocket|English|WebP|PNG|JPG|MP4|WebM|MOV|ZIP|TXT|CSV|DOCX|XLSX|PPTX|H|OK|ID|URL|S3|API|KPI|DIRECT|FACEBOOK|GOOGLE_ADS|REFERRAL|ORGANIC_SEARCH|EMAIL|INSTAGRAM|YOUTUBE|TIKTOK|LINKEDIN|OTHER|STUB-VISA|VISA|N\/A|ON|OFF|Aa|NJ|RH|AR|TA|IC|MA|FA|QA|UI|CPA|CTA)$/

test('I18N-01 /bn crawl: no missing keys, no English UI strings', async ({ browser }) => {
  test.setTimeout(15 * 60_000)
  const ctx = await browser.newContext(); await signIn(ctx, P.ADM); const page = await ctx.newPage()
  const findings: Record<string, string[]> = {}
  // data strings shown on pages (course titles, names, lesson titles) are not UI copy
  const data = new Set<string>()
  for (const c of (await call('GET', '/courses?pageSize=100')).body.items) { data.add(c.title); c.teachers.forEach((t: any) => data.add(t.fullName)) }
  for (const p of PAGES) {
    await flushRateLimits()
    await page.goto(`/bn${p}`); await settle(page)
    const text = await page.locator('body').innerText()
    const keys = text.match(/\b[a-z]+(\.[a-zA-Z0-9_]+){1,4}\b/g)?.filter((k) => !/\.(com|example|bd|app|ts|png|pdf|txt)$/.test(k) && !/^(www|api)\./.test(k)) ?? []
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
    const english = lines.filter((l) => {
      if ([...data].some((d) => l.includes(d))) return false
      if (/@|https?:|ORD-\d|^[\d\s.,:%/৳+\-−()]+$/.test(l)) return false
      const words = l.match(/[A-Za-z][A-Za-z'’-]+/g) ?? []
      const latin = words.filter((w) => !ALLOW.test(w))
      return latin.length >= 2 && !/[ঀ-৿]/.test(l)
    })
    if (keys.length || english.length) findings[p] = [...keys.map((k) => 'KEY ' + k), ...english.slice(0, 12)]
  }
  save('i18n01', findings)
  expect(Object.keys(findings)).toEqual([])
})

test('I18N-02/03/04/05/06/10 switcher, locale 404, fonts, numbers, dates, badge', async ({ browser }) => {
  const out: Record<string, unknown> = {}
  const ctx = await browser.newContext(); const s = await signIn(ctx, P.S2); const page = await ctx.newPage()
  await page.goto('/en/courses?language=bn&price=paid'); await settle(page)
  await page.getByRole('link', { name: 'বাংলা' }).first().click().catch(async () => page.getByRole('button', { name: 'বাংলা' }).first().click())
  await page.waitForTimeout(2000); await settle(page)
  out.switch = { url: page.url(), profileLocale: (await call('GET', '/me', s.token)).body?.preferredLocale }
  await page.getByRole('link', { name: 'EN' }).first().click().catch(() => {}); await page.waitForTimeout(1500)
  for (const p of ['/fr/courses', '/xx', '/de']) { const r = await page.goto(p); await settle(page); out[p] = { url: page.url(), http: r?.status(), is404: await shows404(page, 'en') || await shows404(page, 'bn') } }
  for (const l of ['en', 'bn']) {
    await page.goto(`/${l}/courses/${C.english.slug}`); await settle(page)
    out[`font-${l}`] = { lang: await page.locator('html').getAttribute('lang'), h1: await page.locator('h1').first().evaluate((e) => getComputedStyle(e).fontFamily), body: await page.locator('main p').first().evaluate((e) => getComputedStyle(e).fontFamily).catch(() => null) }
    out[`money-${l}`] = (await page.locator('main').innerText()).match(/(BDT|৳)\s?[\d০-৯,]+/g)?.slice(0, 3)
    await page.goto(`/${l}/account/orders`); await settle(page)
    out[`dates-${l}`] = (await page.locator('main').innerText()).match(/ORD-2026-\d+\t[^\t]+/g)?.slice(0, 2)
    out[`bnDigits-${l}`] = /[০-৯]/.test(await page.locator('main').innerText())
    await page.goto(`/${l}/account/orders/01a2381c-b962-75e9-a5c0-47943e6fff0b`); await settle(page)
    out[`orderTime-${l}`] = (await page.locator('main').innerText()).match(/[^\n]*Dhaka[^\n]*|[^\n]*ঢাকা[^\n]*/)?.[0]
  }
  out.badgeBnUiEnglishCourse = (await (async () => { await page.goto(`/bn/courses/${C.english.slug}`); await settle(page); return (await page.locator('main').innerText()).match(/\bEN\b|ইংরেজি|English/)?.[0] })())
  out.orderPaidUtc = (await call('GET', '/orders/01a2381c-b962-75e9-a5c0-47943e6fff0b', s.token)).body?.paidAt
  save('i18n02-10', out)
  expect((out['/fr/courses'] as any).is404).toBe(true); expect((out['/xx'] as any).is404).toBe(true)
  expect(out['bnDigits-bn']).toBe(false)
})

test('I18N-07 every error code has en + bn copy', async () => {
  const md = fs.readFileSync(path.join(__dirname, '../../../Agentic_AI_Docs/error-codes.md'), 'utf8')
  const codes = [...new Set(md.match(/`([A-Z][A-Z0-9_]{3,})`/g)?.map((c) => c.slice(1, -1)))]
  const en = JSON.parse(fs.readFileSync(path.join(__dirname, '../messages/en.json'), 'utf8')).errors
  const bn = JSON.parse(fs.readFileSync(path.join(__dirname, '../messages/bn.json'), 'utf8')).errors
  const ignore = /^(PRIMARY|UNIQUE|NULL|DECIMAL|SIGNAL|SQLSTATE|MESSAGE_TEXT|DB_|HTTP|JSON|UTC|ID|IDS)$/
  const missing = codes.filter((c) => !ignore.test(c) && (!en[c] || !bn[c]))
  save('i18n07', { codes: codes.length, missing })
  expect(missing).toEqual([])
})

test('I18N-08/09 Bangla round-trip and long strings at 390', async ({ browser }) => {
  const F = fx(); const ca = await login(P.CA1); const out: Record<string, unknown> = {}
  const text = 'ক্ষ্ম জ্ঞান ঙ্ক্ষ — বাংলা যুক্তাক্ষর 😀👍'
  const n = (await call('POST', '/nodes', ca.token, { courseId: F.C_BN.id, parentId: F.C_BN.chapterId, nodeType: 'LESSON', title: 'বাংলা পাঠ', sortKey: 'b5' })).body
  await call('POST', `/nodes/${n.id}/draft`, ca.token, { title: 'বাংলা পাঠ ক্ষ্ম 😀', contentKind: 'TEXT', body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] } })
  await call('POST', `/nodes/${n.id}/publish`, ca.token, {})
  const rev = (await call('GET', `/nodes/${n.id}/revisions`, ca.token)).body
  out.roundTrip = { title: rev.live?.title, bodyOk: JSON.stringify(rev.live?.body ?? '').includes(text) }
  out.searchBn = (await call('GET', `/search?q=${encodeURIComponent('কিউএ বাংলা')}`)).body?.total
  out.reviewBn = JSON.stringify((await call('GET', `/reviews?courseId=${C.english.id}`)).body).includes('উচ্চারণ')
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); await signIn(ctx, P.ADM); const page = await ctx.newPage()
  const overflow: Record<string, unknown> = {}
  for (const p of ['/bn', '/bn/courses', `/bn/courses/${C.english.slug}`, `/bn/checkout/${F.C_PAID.slug}`, '/bn/account/orders', `/bn/studio/courses/${C.english.id}`, '/bn/admin/users', '/bn/admin/orders']) {
    await flushRateLimits(); await page.goto(p); await settle(page)
    overflow[p] = await page.evaluate(() => ({ pageScrollX: document.documentElement.scrollWidth > window.innerWidth + 1, clipped: [...document.querySelectorAll('button, a, [role=tab], th')].filter((e) => { const el = e as HTMLElement; return el.offsetWidth > 0 && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX !== 'auto' }).map((e) => (e as HTMLElement).innerText.slice(0, 30)).slice(0, 5) }))
    await page.screenshot({ path: `${OUT}/390${p.replace(/\//g, '_')}.png` })
  }
  out.overflow = overflow
  save('i18n08-09', out)
  expect((out.roundTrip as any).bodyOk).toBe(true)
})
