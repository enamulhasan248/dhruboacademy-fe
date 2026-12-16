import fs from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { EVID, P, call, flushRateLimits, fx, login, mailBody, settle, signIn, sql, uid, waitMail, type Session } from './lib'

const OUT = `${EVID}/chk`
const save = (name: string, data: unknown) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data, null, 1)) }
test.beforeEach(async () => { await flushRateLimits() })
const NEWPW = 'qa-pass-2026!x'
const main = (page: Page) => page.locator('#main').last().innerText()
async function newStudent(locale: 'en' | 'bn' = 'en'): Promise<Session & { email: string }> {
  await flushRateLimits()
  const email = `qa.chk2.${uid()}@email.com`
  await call('POST', '/auth/register', undefined, { email, password: NEWPW, fullName: 'QA Buyer', preferredLocale: locale })
  const m = await waitMail(email, 1)
  await call('POST', '/auth/verify-email', undefined, { token: decodeURIComponent(/token=([^&\s"]+)/.exec((await mailBody(m[0].ID)).Text)![1]) })
  return { ...(await login(email, NEWPW)), email }
}
async function openCheckout(browser: import('@playwright/test').Browser, s: { email: string }, slug: string, locale = 'en') {
  const ctx = await browser.newContext(); await signIn(ctx, s.email, NEWPW)
  const page = await ctx.newPage(); await page.goto(`/${locale}/checkout/${slug}`); await settle(page)
  return page
}
const consent = (page: Page) => page.getByRole('checkbox').first().check()

test('CHK-01 happy path via UI + stub Pay; receipt email', async ({ browser }) => {
  const F = fx(); const b = await newStudent('en')
  const page = await openCheckout(browser, b, F.C_PAID.slug)
  await consent(page)
  await page.getByRole('button', { name: 'Pay with SSLCommerz' }).click()
  await page.waitForURL(/stub\/checkout/, { timeout: 30_000 })
  const enrolledOnGateway = sql(`select count(*) from enrollments where user_id='${b.user.id}' and course_id='${F.C_PAID.id}'`)
  await page.getByRole('button', { name: 'Pay' }).click()
  await page.waitForURL(/checkout\/result/, { timeout: 30_000 })
  const states: string[] = []
  for (let i = 0; i < 8; i++) { states.push((await main(page).catch(() => '')).split('\n')[0]); await page.waitForTimeout(800) }
  await page.screenshot({ path: `${OUT}/chk01-result.png` })
  const mails = await waitMail(b.email, 2, 45_000)
  const receipt = mails.find((m) => /receipt/i.test(m.Subject))
  const enr = sql(`select concat(status,'/',source) from enrollments where user_id='${b.user.id}' and course_id='${F.C_PAID.id}'`)
  save('chk01', { enrolledOnGateway, states: [...new Set(states)], enrollment: enr, receipt: receipt?.Subject ?? null })
  expect(enrolledOnGateway).toBe('0'); expect(enr).toBe('ACTIVE/PURCHASE'); expect(receipt).toBeTruthy()
  expect(states.some((s) => /Payment successful/.test(s))).toBe(true)
})

test('CHK-09/10 UI: unpublished course; price changed in another tab', async ({ browser }) => {
  const F = fx(); const b = await newStudent(); const out: Record<string, unknown> = {}
  let page = await openCheckout(browser, b, F.C_UNPUB.slug)
  out.unpub = (await main(page)).slice(0, 200)
  page = await openCheckout(browser, b, F.C_OTHER.slug)
  const ca = await login(P.CA1); const s = (await call('GET', `/studio/courses/${F.C_OTHER.id}`, ca.token)).body
  await call('PATCH', `/courses/${F.C_OTHER.id}`, ca.token, { lockVersion: s.lockVersion, price: 1300 })
  await consent(page); await page.getByRole('button', { name: 'Pay with SSLCommerz' }).click(); await page.waitForTimeout(3000)
  out.priceChanged = (await main(page)).slice(0, 500)
  const s2 = (await call('GET', `/studio/courses/${F.C_OTHER.id}`, ca.token)).body
  await call('PATCH', `/courses/${F.C_OTHER.id}`, ca.token, { lockVersion: s2.lockVersion, price: 1200 })
  save('chk09-10-ui', out)
  expect(out.priceChanged).toMatch(/price changed/i); expect(out.priceChanged).toMatch(/1,300/)
})

test('CHK-12/13/15 UI coupons: discount line, remove, errors translated (bn), Enroll free', async ({ browser }) => {
  const F = fx(); const out: Record<string, unknown> = {}
  for (const locale of ['en', 'bn']) {
    const b = await newStudent(locale as 'en'); const page = await openCheckout(browser, b, F.C_PAID.slug, locale)
    const apply = async (code: string) => { await page.getByRole('textbox').first().fill(code); await page.getByRole('button', { name: /^(Apply|প্রয়োগ.*)$/ }).first().click(); await page.waitForTimeout(1500); return (await main(page)).replace(/\n+/g, ' / ').slice(0, 400) }
    out[`${locale} PCT20`] = await apply('PCT20')
    const remove = page.getByRole('button', { name: /remove|সরান|×/i }).first()
    out[`${locale} removeButton`] = await remove.count()
    if (await remove.count()) { await remove.click(); await page.waitForTimeout(800); out[`${locale} afterRemove`] = (await main(page)).replace(/\n+/g, ' / ').slice(0, 300) }
    for (const c of ['NOPE-XYZ', 'EXPIRED', 'MIN2000']) { await flushRateLimits(); out[`${locale} ${c}`] = await apply(c) }
    await page.reload(); await settle(page)
    out[`${locale} FREE100`] = await apply('FREE100')
    out[`${locale} buttonAfterFree`] = await page.locator('main form button[type=submit], main button').allInnerTexts()
  }
  save('chk12-13-15-ui', out)
  expect(String(out['en PCT20'])).toMatch(/Discount \(PCT20\)/)
  expect(String(out['en buttonAfterFree'])).toMatch(/Enroll for free/)
  expect(String(out['bn NOPE-XYZ'])).not.toMatch(/COUPON_NOT_FOUND|not found/i)
})

test('CHK-20 order expiry via settings; Pay → ORDER_EXPIRED; coupon released', async () => {
  test.setTimeout(700_000)
  const F = fx(); const adm = await login(P.ADM); const b = await newStudent()
  await call('PATCH', '/admin/settings/order_ttl_minutes', adm.token, { value: 5, reason: 'QA CHK-20' })
  const o = await call('POST', '/orders', b.token, { courseId: F.C_PAID.id, expectedPrice: 1000, couponCode: 'PCT20' }, { 'idempotency-key': `qa-${uid()}` })
  await call('PATCH', '/admin/settings/order_ttl_minutes', adm.token, { value: 60, reason: 'QA CHK-20 restore' })
  const before = sql(`select status from coupon_redemptions where order_id='${o.body.id}'`)
  let st = ''
  for (let i = 0; i < 54 && st !== 'EXPIRED'; i++) { await new Promise((r) => setTimeout(r, 10_000)); st = (await call('GET', `/orders/${o.body.id}`, b.token)).body.status }
  const after = sql(`select status from coupon_redemptions where order_id='${o.body.id}'`)
  const payAfter = await call('POST', `/orders/${o.body.id}/pay`, b.token, {}, { 'idempotency-key': `qa-${uid()}` })
  save('chk20', { created: o.body?.expiresAt, finalStatus: st, couponCountBefore: before, couponCountAfter: after, payAfter: payAfter.body?.code })
  expect(st).toBe('EXPIRED'); expect(payAfter.body?.code).toBe('ORDER_EXPIRED')
})

test('CHK-26 result-page variants en + bn', async ({ browser }) => {
  const F = fx(); const out: Record<string, unknown> = {}
  const b = await newStudent()
  // success + failed + cancelled + confirming on separate orders
  const o1 = (await call('POST', '/orders', b.token, { courseId: F.C_OTHER.id, expectedPrice: 1200 }, { 'idempotency-key': `qa-${uid()}` })).body
  const ctx = await browser.newContext(); await signIn(ctx, b.email, NEWPW); const page = await ctx.newPage()
  for (const l of ['en', 'bn']) {
    await page.goto(`/${l}/checkout/result?order=${o1.id}`); await settle(page); await page.waitForTimeout(1500)
    out[`${l} pending`] = (await main(page)).split('\n').slice(0, 3).join(' / ')
  }
  // owned: S1 opens result of their own paid order
  const ctx2 = await browser.newContext(); await signIn(ctx2, P.S1); const p2 = await ctx2.newPage()
  for (const l of ['en', 'bn']) { await p2.goto(`/${l}/checkout/result?order=01a2381c-ac67-75cd-bcf2-4ba022e7ff7e`); await settle(p2); await p2.waitForTimeout(1500); out[`${l} paid`] = (await main(p2)).split('\n').slice(0, 3).join(' / ') }
  // expired order (from CHK-20 if present)
  const exp = sql("select o.id from orders o where o.status='EXPIRED' limit 1")
  out.expiredOrderId = exp || null
  // pending long: watch the pending one for 90 s
  await page.goto(`/en/checkout/result?order=${o1.id}`); await settle(page)
  let polls = 0; page.on('request', (r) => { if (r.url().includes(`/orders/${o1.id}`)) polls++ })
  await page.waitForTimeout(90_000)
  out['en after 90s'] = (await main(page)).split('\n').slice(0, 3).join(' / '); out.pollsIn90s = polls
  save('chk26', out)
  expect(String(out['bn pending'])).not.toMatch(/Confirming|Payment/)
})

test('CHK-27 orders list: status filter, pending → Resume, empty state', async ({ browser }) => {
  const F = fx(); const b = await newStudent(); const out: Record<string, unknown> = {}
  let page = await openCheckout(browser, b, F.C_PAID.slug)
  await page.goto('/en/account/orders'); await settle(page); out.empty = (await main(page)).slice(0, 300)
  await call('POST', '/orders', b.token, { courseId: F.C_PAID.id, expectedPrice: 1000 }, { 'idempotency-key': `qa-${uid()}` })
  await page.reload(); await settle(page); out.withPending = (await main(page)).replace(/\n+/g, ' / ').slice(0, 500)
  const s1ctx = await browser.newContext(); await signIn(s1ctx, P.S1); page = await s1ctx.newPage()
  await page.goto('/en/account/orders'); await settle(page)
  await page.getByLabel('Status').selectOption('REFUNDED'); await page.waitForTimeout(1500)
  out.filterRefunded = (await main(page)).replace(/\n+/g, ' / ').slice(0, 400)
  save('chk27', out)
  expect(String(out.withPending)).toMatch(/Resume payment/)
})
